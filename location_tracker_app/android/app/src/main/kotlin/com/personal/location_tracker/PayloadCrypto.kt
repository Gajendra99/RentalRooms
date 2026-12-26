package com.personal.location_tracker

import android.util.Base64
import org.json.JSONObject
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * AES-256-GCM payload encryption compatible with src/lib/crypto.ts:
 * Envelope format: { "encrypted": true, "v": 1, "iv": "<base64>", "data": "<base64>" }
 */
object PayloadCrypto {
    private const val IV_LENGTH_BYTES = 12
    private const val TAG_LENGTH_BITS = 128

    private fun hexToBytes(hex: String): ByteArray {
        val clean = hex.trim()
        require(clean.length == 64 && clean.all { it.isDigit() || it.lowercaseChar() in 'a'..'f' }) {
            "API_PAYLOAD_ENCRYPTION_KEY must be a 64-character hex string."
        }
        return ByteArray(32) { i ->
            clean.substring(i * 2, i * 2 + 2).toInt(16).toByte()
        }
    }

    fun encryptJson(plainJson: String, keyHex: String): JSONObject {
        val keyBytes = hexToBytes(keyHex)
        val iv = ByteArray(IV_LENGTH_BYTES)
        SecureRandom().nextBytes(iv)

        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        val keySpec = SecretKeySpec(keyBytes, "AES")
        val gcmSpec = GCMParameterSpec(TAG_LENGTH_BITS, iv)
        cipher.init(Cipher.ENCRYPT_MODE, keySpec, gcmSpec)

        val ciphertext = cipher.doFinal(plainJson.toByteArray(Charsets.UTF_8))

        return JSONObject().apply {
            put("encrypted", true)
            put("v", 1)
            put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
            put("data", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
        }
    }

    fun decryptIfEnvelope(responseText: String, keyHex: String): String {
        val trimmed = responseText.trim()
        if (!trimmed.startsWith("{")) return responseText
        val obj = JSONObject(trimmed)
        if (!obj.optBoolean("encrypted", false) || obj.optInt("v", 0) != 1) {
            return responseText
        }
        val ivB64 = obj.optString("iv", "")
        val dataB64 = obj.optString("data", "")
        if (ivB64.isEmpty() || dataB64.isEmpty()) return responseText

        val keyBytes = hexToBytes(keyHex)
        val iv = Base64.decode(ivB64, Base64.DEFAULT)
        val data = Base64.decode(dataB64, Base64.DEFAULT)

        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        val keySpec = SecretKeySpec(keyBytes, "AES")
        val gcmSpec = GCMParameterSpec(TAG_LENGTH_BITS, iv)
        cipher.init(Cipher.DECRYPT_MODE, keySpec, gcmSpec)

        return String(cipher.doFinal(data), Charsets.UTF_8)
    }
}
