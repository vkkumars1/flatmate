// Local details for the public city pages (/flatmates/gurugram and so on). Search engines read these pages,
// so each city has its own areas, office hubs and a rough rent range.
import { CITIES } from './cities'

export type CityGuide = {
  name: (typeof CITIES)[number]
  slug: string
  // Other names people search for, like Bengaluru or Gurgaon.
  alias?: string
  areas: string[]
  offices: string[]
  // Rough monthly rent for one room in a shared flat, in thousands of rupees. A guide, not a quote.
  rent: [number, number]
}

const DATA: Record<(typeof CITIES)[number], Omit<CityGuide, 'name' | 'slug'>> = {
  Gurugram: {
    alias: 'Gurgaon',
    areas: ['Sector 45', 'DLF Phase 3', 'Sushant Lok', 'Sector 56', 'Golf Course Extension'],
    offices: ['Cyber City', 'Golf Course Road', 'Udyog Vihar', 'Sohna Road'],
    rent: [12, 25],
  },
  Bangalore: {
    alias: 'Bengaluru',
    areas: ['Indiranagar', 'HSR Layout', 'BTM Layout', 'Marathahalli', 'Koramangala'],
    offices: ['Koramangala', 'Whitefield', 'Bellandur', 'Manyata Tech Park'],
    rent: [12, 25],
  },
  Pune: {
    areas: ['Aundh', 'Wakad', 'Kalyani Nagar', 'Baner', 'Viman Nagar'],
    offices: ['Hinjewadi', 'Baner', 'Kharadi', 'Magarpatta'],
    rent: [9, 18],
  },
  Delhi: {
    alias: 'New Delhi',
    areas: ['Malviya Nagar', 'Lajpat Nagar', 'Hauz Khas', 'Kalkaji', 'Rajouri Garden'],
    offices: ['Connaught Place', 'Saket', 'Nehru Place', 'Okhla'],
    rent: [10, 22],
  },
  Mumbai: {
    areas: ['Andheri West', 'Bandra East', 'Powai', 'Goregaon', 'Malad West'],
    offices: ['BKC', 'Andheri East', 'Lower Parel', 'Powai'],
    rent: [15, 35],
  },
  Hyderabad: {
    areas: ['Gachibowli', 'Kondapur', 'Madhapur', 'Banjara Hills', 'Kukatpally'],
    offices: ['HITEC City', 'Financial District', 'Gachibowli', 'Madhapur'],
    rent: [9, 18],
  },
  Chennai: {
    areas: ['Adyar', 'Velachery', 'Anna Nagar', 'T Nagar', 'OMR Thoraipakkam'],
    offices: ['OMR', 'Guindy', 'Tidel Park', 'Nungambakkam'],
    rent: [9, 18],
  },
  Noida: {
    areas: ['Sector 62', 'Sector 50', 'Sector 137', 'Sector 76', 'Greater Noida West'],
    offices: ['Sector 62', 'Sector 125', 'Sector 135', 'Film City'],
    rent: [9, 18],
  },
  Kolkata: {
    areas: ['Salt Lake', 'New Town', 'Ballygunge', 'Gariahat', 'Behala'],
    offices: ['Sector V', 'Park Street', 'New Town', 'Camac Street'],
    rent: [7, 15],
  },
  Ahmedabad: {
    areas: ['Prahlad Nagar', 'Satellite', 'Bodakdev', 'Navrangpura', 'Thaltej'],
    offices: ['SG Highway', 'GIFT City', 'Prahlad Nagar', 'Ashram Road'],
    rent: [7, 14],
  },
  Jaipur: {
    areas: ['Malviya Nagar', 'Vaishali Nagar', 'C Scheme', 'Mansarovar', 'Jagatpura'],
    offices: ['Mahindra World City', 'Sitapura', 'C Scheme', 'Tonk Road'],
    rent: [6, 12],
  },
  Chandigarh: {
    areas: ['Sector 22', 'Sector 35', 'Sector 15', 'Mohali Phase 7', 'Zirakpur'],
    offices: ['IT Park', 'Industrial Area', 'Sector 17', 'Mohali Quark City'],
    rent: [8, 15],
  },
  Indore: {
    areas: ['Vijay Nagar', 'Palasia', 'Bhawarkua', 'Nipania', 'Scheme 54'],
    offices: ['Vijay Nagar', 'Super Corridor', 'Crystal IT Park', 'AB Road'],
    rent: [6, 11],
  },
  Kochi: {
    alias: 'Cochin',
    areas: ['Kakkanad', 'Edappally', 'Kaloor', 'Panampilly Nagar', 'Vyttila'],
    offices: ['Infopark', 'SmartCity', 'MG Road', 'Kakkanad'],
    rent: [7, 13],
  },
  Nagpur: {
    areas: ['Dharampeth', 'Civil Lines', 'Sadar', 'Manish Nagar', 'Pratap Nagar'],
    offices: ['MIHAN', 'Sitabuldi', 'Civil Lines', 'Hingna'],
    rent: [5, 10],
  },
}

/** Every city guide, in the same order as the app's city list. */
export const CITY_GUIDES: CityGuide[] = CITIES.map((name) => ({ name, slug: name.toLowerCase(), ...DATA[name] }))

/** Finds a guide by its URL slug, for example "gurugram". */
export const guideFor = (slug: string) => CITY_GUIDES.find((g) => g.slug === slug.toLowerCase())
