import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding RentalRooms database...");

  // 1. Master Options (Admin-managed dropdowns)
  const options: Array<{ category: string; code: string; label: string; meta?: string; sortOrder: number }> = [
    // Property Types
    { category: "PROPERTY_TYPE", code: "SINGLE_ROOM", label: "Single Room", sortOrder: 1 },
    { category: "PROPERTY_TYPE", code: "SINGLE_ROOM_KITCHEN", label: "Single Room with Kitchen", sortOrder: 2 },
    { category: "PROPERTY_TYPE", code: "STUDIO", label: "Studio Apartment", sortOrder: 3 },
    { category: "PROPERTY_TYPE", code: "1_BHK", label: "1 BHK", sortOrder: 4 },
    { category: "PROPERTY_TYPE", code: "2_BHK", label: "2 BHK", sortOrder: 5 },
    { category: "PROPERTY_TYPE", code: "3_BHK", label: "3 BHK", sortOrder: 6 },
    { category: "PROPERTY_TYPE", code: "4_BHK_PLUS", label: "4+ BHK", sortOrder: 7 },
    { category: "PROPERTY_TYPE", code: "SHARED_ROOM", label: "Shared Room / Bed", sortOrder: 8 },
    { category: "PROPERTY_TYPE", code: "PG_HOSTEL", label: "PG / Hostel", sortOrder: 9 },
    { category: "PROPERTY_TYPE", code: "FULL_HOUSE", label: "Full House / Villa", sortOrder: 10 },

    // Available For
    { category: "AVAILABLE_FOR", code: "ANYONE", label: "Anyone", sortOrder: 1 },
    { category: "AVAILABLE_FOR", code: "FAMILY", label: "Family", sortOrder: 2 },
    { category: "AVAILABLE_FOR", code: "COUPLE", label: "Couple", sortOrder: 3 },
    { category: "AVAILABLE_FOR", code: "MARRIED", label: "Married Couple", sortOrder: 4 },
    { category: "AVAILABLE_FOR", code: "UNMARRIED", label: "Unmarried Couple", sortOrder: 5 },
    { category: "AVAILABLE_FOR", code: "BOYS", label: "Only Boys / Men", sortOrder: 6 },
    { category: "AVAILABLE_FOR", code: "GIRLS", label: "Only Girls / Women", sortOrder: 7 },
    { category: "AVAILABLE_FOR", code: "STUDENTS", label: "Students", sortOrder: 8 },
    { category: "AVAILABLE_FOR", code: "WORKING", label: "Working Professionals", sortOrder: 9 },

    // Amenities
    { category: "AMENITY", code: "WIFI", label: "High-Speed Wi-Fi", sortOrder: 1 },
    { category: "AMENITY", code: "AC", label: "Air Conditioner (AC)", sortOrder: 2 },
    { category: "AMENITY", code: "BED", label: "Bed & Mattress", sortOrder: 3 },
    { category: "AMENITY", code: "WARDROBE", label: "Wardrobe / Cupboard", sortOrder: 4 },
    { category: "AMENITY", code: "DESK", label: "Study / Work Desk", sortOrder: 5 },
    { category: "AMENITY", code: "FAN", label: "Ceiling Fan", sortOrder: 6 },
    { category: "AMENITY", code: "FRIDGE", label: "Refrigerator", sortOrder: 7 },
    { category: "AMENITY", code: "WASHING_MACHINE", label: "Washing Machine", sortOrder: 8 },
    { category: "AMENITY", code: "MICROWAVE", label: "Microwave", sortOrder: 9 },
    { category: "AMENITY", code: "GAS_STOVE", label: "Gas Stove", sortOrder: 10 },
    { category: "AMENITY", code: "RO_WATER", label: "Water Purifier (RO)", sortOrder: 11 },
    { category: "AMENITY", code: "GEYSER", label: "Geyser / Hot Water", sortOrder: 12 },
    { category: "AMENITY", code: "POWER_BACKUP", label: "Power Backup / Inverter", sortOrder: 13 },
    { category: "AMENITY", code: "CCTV", label: "CCTV Cameras", sortOrder: 14 },
    { category: "AMENITY", code: "SECURITY", label: "24x7 Security Guard", sortOrder: 15 },
    { category: "AMENITY", code: "BALCONY", label: "Balcony", sortOrder: 16 },
    { category: "AMENITY", code: "GYM", label: "Gym Access", sortOrder: 17 },
    { category: "AMENITY", code: "TV", label: "Television", sortOrder: 18 },

    // Additional Cost Types
    { category: "COST_TYPE", code: "ELECTRICITY", label: "Electricity", meta: JSON.stringify({ unit: "kWh" }), sortOrder: 1 },
    { category: "COST_TYPE", code: "WATER", label: "Water Usage", meta: JSON.stringify({ unit: "month" }), sortOrder: 2 },
    { category: "COST_TYPE", code: "GAS", label: "Cooking Gas", meta: JSON.stringify({ unit: "month" }), sortOrder: 3 },
    { category: "COST_TYPE", code: "WIFI", label: "Internet / Wi-Fi", meta: JSON.stringify({ unit: "month" }), sortOrder: 4 },
    { category: "COST_TYPE", code: "MAINTENANCE", label: "Building Maintenance", meta: JSON.stringify({ unit: "month" }), sortOrder: 5 },
    { category: "COST_TYPE", code: "PARKING", label: "Parking Fee", meta: JSON.stringify({ unit: "month" }), sortOrder: 6 },
    { category: "COST_TYPE", code: "GARBAGE", label: "Garbage / Cleaning", meta: JSON.stringify({ unit: "month" }), sortOrder: 7 },
    { category: "COST_TYPE", code: "MEALS", label: "Food / Meals", meta: JSON.stringify({ unit: "month" }), sortOrder: 8 },
    { category: "COST_TYPE", code: "AC_CHARGE", label: "AC / Heater Surcharge", meta: JSON.stringify({ unit: "month" }), sortOrder: 9 },

    // Default Property Restrictions (Owners can select these OR add new custom ones)
    { category: "RESTRICTION", code: "NO_SMOKING", label: "No Smoking", sortOrder: 1 },
    { category: "RESTRICTION", code: "NO_PETS", label: "No Pets Allowed", sortOrder: 2 },
    { category: "RESTRICTION", code: "NO_ALCOHOL", label: "No Alcohol", sortOrder: 3 },
    { category: "RESTRICTION", code: "NO_LOUD_MUSIC", label: "No Loud Music / Parties", sortOrder: 4 },
    { category: "RESTRICTION", code: "NO_OVERNIGHT_GUESTS", label: "No Overnight Guests", sortOrder: 5 },
    { category: "RESTRICTION", code: "GATE_CURFEW", label: "Gate Closing Time / Curfew", sortOrder: 6 },
    { category: "RESTRICTION", code: "VEG_ONLY", label: "Vegetarian Cooking Only", sortOrder: 7 },
    { category: "RESTRICTION", code: "NO_DRILLING", label: "No Wall Drilling / Damage", sortOrder: 8 },
    { category: "RESTRICTION", code: "NO_COOKING", label: "No Cooking Inside Room", sortOrder: 9 },

    // Currencies (with approximate rate to USD for cross-currency search comparison)
    { category: "CURRENCY", code: "INR", label: "INR (₹)", meta: JSON.stringify({ symbol: "₹", rateToUsd: 0.012 }), sortOrder: 1 },
    { category: "CURRENCY", code: "USD", label: "USD ($)", meta: JSON.stringify({ symbol: "$", rateToUsd: 1 }), sortOrder: 2 },
    { category: "CURRENCY", code: "EUR", label: "EUR (€)", meta: JSON.stringify({ symbol: "€", rateToUsd: 1.08 }), sortOrder: 3 },
    { category: "CURRENCY", code: "GBP", label: "GBP (£)", meta: JSON.stringify({ symbol: "£", rateToUsd: 1.27 }), sortOrder: 4 },
    { category: "CURRENCY", code: "AED", label: "AED (د.إ)", meta: JSON.stringify({ symbol: "AED ", rateToUsd: 0.27 }), sortOrder: 5 },
  ];

  for (const opt of options) {
    await prisma.masterOption.upsert({
      where: { category_code: { category: opt.category, code: opt.code } },
      update: { label: opt.label, meta: opt.meta ?? null, sortOrder: opt.sortOrder },
      create: opt,
    });
  }

  // 2. Seed Users (passwords are hashed with bcrypt; everything else is readable)
  const commonHash = await bcrypt.hash("Admin@123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@gmail.com" },
    update: { passwordHash: commonHash, role: "ADMIN", status: "ACTIVE", isVerified: true },
    create: {
      name: "Platform Admin",
      email: "admin@gmail.com",
      passwordHash: commonHash,
      phone: "+91 90000 00001",
      role: "ADMIN",
      isVerified: true,
      currency: "INR",
      language: "en",
    },
  });

  const owner1 = await prisma.user.upsert({
    where: { email: "owner@gmail.com" },
    update: { passwordHash: commonHash, role: "OWNER", status: "ACTIVE", isVerified: true },
    create: {
      name: "Rohan Sharma",
      email: "owner@gmail.com",
      passwordHash: commonHash,
      phone: "+91 98765 43210",
      role: "OWNER",
      isVerified: true,
      currency: "INR",
      language: "en",
    },
  });

  const owner2 = await prisma.user.upsert({
    where: { email: "owner2@gmail.com" },
    update: { passwordHash: commonHash, role: "OWNER", status: "ACTIVE", isVerified: true },
    create: {
      name: "Sarah Jenkins",
      email: "owner2@gmail.com",
      passwordHash: commonHash,
      phone: "+1 415 555 0142",
      role: "OWNER",
      isVerified: true,
      currency: "USD",
      language: "en",
    },
  });

  const user1 = await prisma.user.upsert({
    where: { email: "user@gmail.com" },
    update: { passwordHash: commonHash, role: "USER", status: "ACTIVE", isVerified: true },
    create: {
      name: "Priya Verma",
      email: "user@gmail.com",
      passwordHash: commonHash,
      phone: "+91 91234 56789",
      role: "USER",
      isVerified: true,
      currency: "INR",
      language: "en",
    },
  });

  // 3. Seed Sample Properties (skip if already seeded)
  const existingCount = await prisma.property.count();
  if (existingCount === 0) {
    const p1 = await prisma.property.create({
      data: {
        ownerId: owner1.id,
        title: "Sunlit 1 BHK Apartment near Metro Station",
        description:
          "Clean, spacious 1 BHK on the 3rd floor with great natural light, modular kitchen, attached balcony, and peaceful neighborhood. Walking distance to metro, cafes, and supermarkets.",
        propertyType: "1_BHK",
        areaSqft: 620,
        furnishing: "FULLY_FURNISHED",
        floorNumber: 3,
        totalFloors: 5,
        hasLift: true,
        maxOccupants: 3,
        availableFrom: new Date(),
        minStayMonths: 6,
        noticePeriodDays: 30,
        bathroomType: "ATTACHED",
        kitchenType: "PRIVATE",
        hasSharedArea: true,
        sharedAreaDetails: JSON.stringify(["Rooftop Terrace", "Garden Courtyard"]),
        hasParking: true,
        parkingType: "BOTH",
        parkingCover: "COVERED",
        parkingSpots: 2,
        parkingPaid: false,
        rentAmount: 18500,
        currency: "INR",
        billingCycle: "MONTHLY",
        securityDeposit: 37000,
        oneTimeFee: 0,
        isNegotiable: true,
        availableFor: JSON.stringify(["FAMILY", "COUPLE", "MARRIED", "WORKING"]),
        amenities: JSON.stringify(["WIFI", "AC", "BED", "WARDROBE", "FRIDGE", "WASHING_MACHINE", "RO_WATER", "GEYSER", "POWER_BACKUP", "CCTV", "BALCONY"]),
        restrictions: JSON.stringify(["No Smoking", "No Loud Music / Parties", "No pets on sofa"]),
        images: JSON.stringify([
          { url: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80", caption: "Living Area", isCover: true },
          { url: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80", caption: "Bedroom", isCover: false },
          { url: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1200&q=80", caption: "Modular Kitchen", isCover: false },
        ]),
        address: "14, Green Park Extension, Block C",
        locality: "Green Park",
        city: "New Delhi",
        state: "Delhi",
        country: "India",
        postalCode: "110016",
        latitude: 28.5594,
        longitude: 77.2065,
        status: "ACTIVE",
        isFeatured: true,
        featuredUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        featuredPlan: "BOOST_30D",
        additionalCosts: {
          create: [
            { name: "Electricity", billingMode: "METERED", amount: 8, currency: "INR", unitLabel: "kWh", notes: "Sub-meter installed" },
            { name: "Water Usage", billingMode: "INCLUDED", amount: 0, currency: "INR", notes: "24x7 supply included" },
            { name: "Building Maintenance", billingMode: "FIXED", amount: 1200, currency: "INR", unitLabel: "month" },
          ],
        },
      },
    });

    const p2 = await prisma.property.create({
      data: {
        ownerId: owner1.id,
        title: "Cozy Single Room with Private Kitchen",
        description:
          "Ideal for students or working professionals. Quiet residential street with high-speed Wi-Fi, attached bathroom, and compact private kitchen counter.",
        propertyType: "SINGLE_ROOM_KITCHEN",
        areaSqft: 310,
        furnishing: "SEMI_FURNISHED",
        floorNumber: 1,
        totalFloors: 3,
        hasLift: false,
        maxOccupants: 2,
        availableFrom: new Date(),
        minStayMonths: 3,
        noticePeriodDays: 30,
        bathroomType: "ATTACHED",
        kitchenType: "PRIVATE",
        hasSharedArea: true,
        sharedAreaDetails: JSON.stringify(["Common Balcony", "Washing Area"]),
        hasParking: true,
        parkingType: "BIKE",
        parkingCover: "COVERED",
        parkingSpots: 1,
        parkingPaid: false,
        rentAmount: 9500,
        currency: "INR",
        billingCycle: "MONTHLY",
        securityDeposit: 10000,
        isNegotiable: false,
        availableFor: JSON.stringify(["BOYS", "STUDENTS", "WORKING"]),
        amenities: JSON.stringify(["WIFI", "BED", "WARDROBE", "DESK", "FAN", "GEYSER", "RO_WATER"]),
        restrictions: JSON.stringify(["No Smoking", "No Alcohol", "No Overnight Guests", "Quiet hours after 10:30 PM"]),
        images: JSON.stringify([
          { url: "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=80", caption: "Room View", isCover: true },
          { url: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80", caption: "Attached Bathroom", isCover: false },
        ]),
        address: "88, Koramangala 4th Block",
        locality: "Koramangala",
        city: "Bengaluru",
        state: "Karnataka",
        country: "India",
        postalCode: "560034",
        latitude: 12.9352,
        longitude: 77.6245,
        status: "ACTIVE",
        additionalCosts: {
          create: [
            { name: "Electricity", billingMode: "METERED", amount: 7.5, currency: "INR", unitLabel: "kWh" },
            { name: "Internet / Wi-Fi", billingMode: "INCLUDED", amount: 0, currency: "INR", notes: "100 Mbps fiber included" },
            { name: "Water Usage", billingMode: "FIXED", amount: 300, currency: "INR", unitLabel: "month" },
          ],
        },
      },
    });

    const p3 = await prisma.property.create({
      data: {
        ownerId: owner1.id,
        title: "Modern 2 BHK Family Home with Covered Car Parking",
        description:
          "Spacious 2 BHK corner flat with open views, dedicated covered car parking, security guard, and modular kitchen. Great for families and couples.",
        propertyType: "2_BHK",
        areaSqft: 1050,
        furnishing: "SEMI_FURNISHED",
        floorNumber: 4,
        totalFloors: 8,
        hasLift: true,
        maxOccupants: 5,
        availableFrom: new Date(),
        minStayMonths: 11,
        noticePeriodDays: 60,
        bathroomType: "ATTACHED",
        kitchenType: "PRIVATE",
        hasSharedArea: true,
        sharedAreaDetails: JSON.stringify(["Children Park", "Gym", "Community Hall"]),
        hasParking: true,
        parkingType: "BOTH",
        parkingCover: "COVERED",
        parkingSpots: 2,
        parkingPaid: true,
        rentAmount: 28000,
        currency: "INR",
        billingCycle: "MONTHLY",
        securityDeposit: 56000,
        isNegotiable: true,
        availableFor: JSON.stringify(["FAMILY", "MARRIED", "COUPLE", "UNMARRIED"]),
        amenities: JSON.stringify(["AC", "WARDROBE", "FAN", "GAS_STOVE", "GEYSER", "POWER_BACKUP", "CCTV", "SECURITY", "BALCONY", "GYM"]),
        restrictions: JSON.stringify(["No Loud Music / Parties", "No Wall Drilling / Damage"]),
        images: JSON.stringify([
          { url: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80", caption: "Spacious Hall", isCover: true },
          { url: "https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1200&q=80", caption: "Kitchen", isCover: false },
        ]),
        address: "Tower B, Palm Heights, Baner",
        locality: "Baner",
        city: "Pune",
        state: "Maharashtra",
        country: "India",
        postalCode: "411045",
        latitude: 18.559,
        longitude: 73.7868,
        status: "ACTIVE",
        additionalCosts: {
          create: [
            { name: "Electricity", billingMode: "ACTUAL", currency: "INR", notes: "Paid directly to board" },
            { name: "Cooking Gas", billingMode: "METERED", amount: 55, currency: "INR", unitLabel: "SCM" },
            { name: "Parking Fee", billingMode: "FIXED", amount: 1000, currency: "INR", unitLabel: "month" },
          ],
        },
      },
    });

    await prisma.property.create({
      data: {
        ownerId: owner1.id,
        title: "Safe Girls PG Room with Meals Included",
        description:
          "Clean twin-sharing or private option for girls and female working professionals. Biometric entry, CCTV, homely vegetarian meals, and laundry included.",
        propertyType: "PG_HOSTEL",
        areaSqft: 220,
        furnishing: "FULLY_FURNISHED",
        floorNumber: 2,
        totalFloors: 4,
        hasLift: true,
        maxOccupants: 2,
        availableFrom: new Date(),
        minStayMonths: 2,
        noticePeriodDays: 30,
        bathroomType: "ATTACHED",
        kitchenType: "SHARED",
        hasSharedArea: true,
        sharedAreaDetails: JSON.stringify(["Dining Hall", "TV Lounge", "Rooftop Terrace"]),
        hasParking: true,
        parkingType: "BIKE",
        parkingCover: "OPEN",
        parkingSpots: 1,
        parkingPaid: false,
        rentAmount: 11000,
        currency: "INR",
        billingCycle: "MONTHLY",
        securityDeposit: 11000,
        isNegotiable: false,
        availableFor: JSON.stringify(["GIRLS", "STUDENTS", "WORKING"]),
        amenities: JSON.stringify(["WIFI", "AC", "BED", "WARDROBE", "DESK", "WASHING_MACHINE", "RO_WATER", "GEYSER", "CCTV", "SECURITY"]),
        restrictions: JSON.stringify(["No Smoking", "No Alcohol", "No Overnight Guests", "Gate Closing Time / Curfew", "Vegetarian Cooking Only", "Gate closes at 10:30 PM"]),
        images: JSON.stringify([
          { url: "https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=1200&q=80", caption: "Twin Bedroom", isCover: true },
        ]),
        address: "19, Hinjewadi Phase 1 Road",
        locality: "Hinjewadi",
        city: "Pune",
        state: "Maharashtra",
        country: "India",
        postalCode: "411057",
        latitude: 18.5912,
        longitude: 73.7389,
        status: "ACTIVE",
        additionalCosts: {
          create: [
            { name: "Food / Meals", billingMode: "INCLUDED", amount: 0, currency: "INR", notes: "Breakfast + Dinner included" },
            { name: "Internet / Wi-Fi", billingMode: "INCLUDED", amount: 0, currency: "INR" },
            { name: "AC / Heater Surcharge", billingMode: "METERED", amount: 9, currency: "INR", unitLabel: "kWh" },
          ],
        },
      },
    });

    await prisma.property.create({
      data: {
        ownerId: owner2.id,
        title: "Minimalist Bright Studio Apartment Downtown",
        description:
          "International-ready furnished studio ideal for solo travelers, remote workers, and couples. Walkable to transit, coffee shops, and parks.",
        propertyType: "STUDIO",
        areaSqft: 480,
        furnishing: "FULLY_FURNISHED",
        floorNumber: 5,
        totalFloors: 12,
        hasLift: true,
        maxOccupants: 2,
        availableFrom: new Date(),
        minStayMonths: 1,
        noticePeriodDays: 14,
        bathroomType: "PRIVATE",
        kitchenType: "PRIVATE",
        hasSharedArea: true,
        sharedAreaDetails: JSON.stringify(["Co-working Lounge", "Gym", "Rooftop Deck"]),
        hasParking: true,
        parkingType: "EV",
        parkingCover: "COVERED",
        parkingSpots: 1,
        parkingPaid: true,
        rentAmount: 1450,
        currency: "USD",
        billingCycle: "MONTHLY",
        securityDeposit: 1450,
        isNegotiable: false,
        availableFor: JSON.stringify(["ANYONE", "COUPLE", "WORKING"]),
        amenities: JSON.stringify(["WIFI", "AC", "BED", "WARDROBE", "DESK", "FRIDGE", "MICROWAVE", "WASHING_MACHINE", "GYM", "SECURITY", "TV"]),
        restrictions: JSON.stringify(["No Smoking", "No Loud Music / Parties"]),
        images: JSON.stringify([
          { url: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80", caption: "Studio Bed", isCover: true },
          { url: "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80", caption: "Lounge", isCover: false },
        ]),
        address: "420 Market Street, Unit 504",
        locality: "Downtown",
        city: "San Francisco",
        state: "California",
        country: "United States",
        postalCode: "94105",
        latitude: 37.7912,
        longitude: -122.3988,
        status: "ACTIVE",
        isFeatured: true,
        featuredUntil: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        featuredPlan: "BOOST_15D",
        additionalCosts: {
          create: [
            { name: "Electricity", billingMode: "FIXED", amount: 65, currency: "USD", unitLabel: "month" },
            { name: "Water Usage", billingMode: "INCLUDED", amount: 0, currency: "USD" },
            { name: "Internet / Wi-Fi", billingMode: "INCLUDED", amount: 0, currency: "USD" },
            { name: "Parking Fee", billingMode: "FIXED", amount: 120, currency: "USD", unitLabel: "month", notes: "EV charger included" },
          ],
        },
      },
    });

    // Disabled / Sold-out listing that lives in the demo user's wishlist
    // to showcase the "Inactive in Wishlist" requirement!
    const soldOut = await prisma.property.create({
      data: {
        ownerId: owner1.id,
        title: "Compact 1 BHK Garden Suite (Sold Out Example)",
        description:
          "Ground-floor 1 BHK facing a quiet garden. This listing is marked as Rented / Disabled to demonstrate how saved properties appear as Inactive in a user's wishlist.",
        propertyType: "1_BHK",
        areaSqft: 540,
        furnishing: "SEMI_FURNISHED",
        floorNumber: 0,
        totalFloors: 2,
        hasLift: false,
        maxOccupants: 2,
        bathroomType: "ATTACHED",
        kitchenType: "PRIVATE",
        hasSharedArea: false,
        hasParking: true,
        parkingType: "CAR",
        parkingCover: "OPEN",
        parkingSpots: 1,
        parkingPaid: false,
        rentAmount: 14000,
        currency: "INR",
        billingCycle: "MONTHLY",
        securityDeposit: 28000,
        availableFor: JSON.stringify(["FAMILY", "COUPLE", "MARRIED"]),
        amenities: JSON.stringify(["WIFI", "FAN", "WARDROBE", "GEYSER"]),
        restrictions: JSON.stringify(["No Smoking", "No Pets Allowed"]),
        images: JSON.stringify([
          { url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80", caption: "Exterior", isCover: true },
        ]),
        address: "7, Indiranagar 100 Feet Road",
        locality: "Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        country: "India",
        postalCode: "560038",
        latitude: 12.9784,
        longitude: 77.6408,
        status: "RENTED",
        disabledReason: "Property has been rented out.",
        disabledAt: new Date(),
      },
    });

    // Save 1 active + 1 inactive/rented property into the demo user's wishlist
    await prisma.wishlistItem.createMany({
      data: [
        { userId: user1.id, propertyId: p1.id },
        { userId: user1.id, propertyId: soldOut.id },
      ],
    });

    // Sample inquiry
    await prisma.inquiry.create({
      data: {
        propertyId: p1.id,
        userId: user1.id,
        ownerId: owner1.id,
        message: "Hi Rohan, we are a working couple interested in visiting this weekend. Is Saturday morning available?",
        moveInDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        preferredVisitDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        occupants: 2,
        contactPhone: "+91 91234 56789",
        status: "NEW",
      },
    });

    // Suppress unused variable notice
    void p2;
    void p3;
    void admin;
  }

  console.log("Seed complete!");
  console.log("Demo accounts:");
  console.log("  Admin: admin@gmail.com / Admin@123");
  console.log("  Owner: owner@gmail.com / Admin@123");
  console.log("  User : user@gmail.com  / Admin@123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
