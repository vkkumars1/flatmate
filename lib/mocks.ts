// Sample data used in demo mode and in tests.
// These are made-up people and rooms, so the app has something to show without a backend.

// The signed-in person in demo mode.
export const mockUser = { id: 'u_001', name: 'Aarav Mehta', role: 'user' as const, city: 'Gurugram' }
// A few sample matches with a compatibility score and some lifestyle tags.
export const mockMatches = [
  {
    id: 'm_1',
    name: 'Rhea Kapoor',
    locality: 'Sector 56, Gurugram',
    score: 94,
    tags: ['Early riser', 'Vegetarian'],
  },
  { id: 'm_2', name: 'Kabir Shah', locality: 'Indiranagar, Bangalore', score: 88, tags: ['WFH', 'Plants'] },
  {
    id: 'm_3',
    name: 'Mira Iyer',
    locality: 'DLF Phase 3, Gurugram',
    score: 91,
    tags: ['Quiet evenings', 'Loves to cook'],
  },
]
// A few sample room listings with rent in rupees.
export const mockListings = [
  {
    id: 'l_1',
    title: 'Sunny room in a 3BHK',
    locality: 'Sushant Lok',
    rent: 18500,
    available: 'From 01 Dec',
  },
  {
    id: 'l_2',
    title: 'Quiet nook near the metro',
    locality: 'Hauz Khas',
    rent: 22000,
    available: 'From 15 Dec',
  },
]
