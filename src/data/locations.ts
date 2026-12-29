import type { Landmark, EmergencyContact, SavedPlace } from '../types';

export const SHIVAMOGGA_CENTER: [number, number] = [13.9299, 75.5681];

export const SHIVAMOGGA_LANDMARKS: Landmark[] = [
  {
    id: 'lm-ksrtc',
    nameEn: 'KSRTC Bus Stand',
    nameKn: 'ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣ',
    category: 'bus_stand',
    area: 'Durgigudi',
    lat: 13.9299,
    lng: 75.5681,
    aliases: ['bus stand', 'ksrtc', 'main bus stand', 'ಬಸ್ ನಿಲ್ದಾಣ', 'ಬಸ್ ಸ್ಟ್ಯಾಂಡ್'],
    isSavedDefault: 'bus_stand',
  },
  {
    id: 'lm-railway',
    nameEn: 'Shivamogga Town Railway Station',
    nameKn: 'ಶಿವಮೊಗ್ಗ ಟೌನ್ ರೈಲು ನಿಲ್ದಾಣ',
    category: 'railway',
    area: 'Station Road',
    lat: 13.9384,
    lng: 75.5736,
    aliases: ['railway', 'train station', 'railway station', 'ರೈಲು ನಿಲ್ದಾಣ', 'ರೈಲ್ವೇ'],
    isSavedDefault: 'railway',
  },
  {
    id: 'lm-mcgann',
    nameEn: 'McGann District Hospital',
    nameKn: 'ಮೆಗ್ಗಾನ್ ಜಿಲ್ಲಾ ಆಸ್ಪತ್ರೆ',
    category: 'hospital',
    area: 'Sagar Road',
    lat: 13.9325,
    lng: 75.5612,
    aliases: ['mcgann', 'hospital', 'district hospital', 'govt hospital', 'ಮೆಗ್ಗಾನ್', 'ಆಸ್ಪತ್ರೆ', 'ದವಾಖಾನೆ'],
    isSavedDefault: 'hospital',
  },
  {
    id: 'lm-vidyanagar',
    nameEn: 'Vidyanagar (Sample Home)',
    nameKn: 'ವಿದ್ಯಾನಗರ (ಮನೆ)',
    category: 'residential',
    area: 'Vidyanagar',
    lat: 13.9168,
    lng: 75.5762,
    aliases: ['vidyanagar', 'home', 'house', 'ವಿದ್ಯಾನಗರ', 'ಮನೆ'],
    isSavedDefault: 'home',
  },
  {
    id: 'lm-gopi',
    nameEn: 'Gopi Circle',
    nameKn: 'ಗೋಪಿ ವೃತ್ತ',
    category: 'landmark',
    area: 'B.H. Road',
    lat: 13.9261,
    lng: 75.5653,
    aliases: ['gopi circle', 'bh road', 'circle', 'ಗೋಪಿ ವೃತ್ತ', 'ಗೋಪಿ ಸರ್ಕಲ್'],
  },
  {
    id: 'lm-gandhi',
    nameEn: 'Gandhi Bazaar',
    nameKn: 'ಗಾಂಧಿ ಬಜಾರ್',
    category: 'market',
    area: 'Old Town',
    lat: 13.9222,
    lng: 75.5702,
    aliases: ['gandhi bazaar', 'market', 'bazaar', 'ಗಾಂಧಿ ಬಜಾರ್', 'ಮಾರುಕಟ್ಟೆ'],
  },
  {
    id: 'lm-palace',
    nameEn: 'Shivappa Nayaka Palace Museum',
    nameKn: 'ಶಿವಪ್ಪ ನಾಯಕ ಅರಮನೆ ವಸ್ತುಸಂಗ್ರಹಾಲಯ',
    category: 'landmark',
    area: 'Kote Road',
    lat: 13.9209,
    lng: 75.5754,
    aliases: ['palace', 'museum', 'shivappa nayaka', 'ಅರಮನೆ', 'ಕೋಟೆ'],
  },
  {
    id: 'lm-dc-office',
    nameEn: 'Deputy Commissioner Office (DC Office)',
    nameKn: 'ಜಿಲ್ಲಾಧಿಕಾರಿ ಕಚೇರಿ (ಡಿಸಿ ಆಫೀಸ್)',
    category: 'govt',
    area: 'Sagar Road',
    lat: 13.9355,
    lng: 75.5594,
    aliases: ['dc office', 'collector', 'deputy commissioner', 'ಡಿಸಿ ಆಫೀಸ್', 'ಜಿಲ್ಲಾಧಿಕಾರಿ ಕಚೇರಿ'],
  },
  {
    id: 'lm-sahyadri',
    nameEn: 'Sahyadri Science College',
    nameKn: 'ಸಹ್ಯಾದ್ರಿ ವಿಜ್ಞಾನ ಕಾಲೇಜು',
    category: 'education',
    area: 'B.H. Road',
    lat: 13.9142,
    lng: 75.5818,
    aliases: ['sahyadri', 'college', 'ಸಹ್ಯಾದ್ರಿ', 'ಕಾಲೇಜು'],
  },
  {
    id: 'lm-nanja',
    nameEn: 'Nanjappa Hospital',
    nameKn: 'ನಂಜಪ್ಪ ಆಸ್ಪತ್ರೆ',
    category: 'hospital',
    area: 'Sagar Road',
    lat: 13.9334,
    lng: 75.5635,
    aliases: ['nanjappa', 'hospital', 'ನಂಜಪ್ಪ ಆಸ್ಪತ್ರೆ'],
  },
  {
    id: 'lm-jayanagar',
    nameEn: 'Jayanagar Cross',
    nameKn: 'ಜಯನಗರ ಕ್ರಾಸ್',
    category: 'residential',
    area: 'Jayanagar',
    lat: 13.9389,
    lng: 75.5535,
    aliases: ['jayanagar', 'ಜಯನಗರ'],
  },
  {
    id: 'lm-vinobanagar',
    nameEn: 'Vinobanagar Market',
    nameKn: 'ವಿನೋಬನಗರ ಮಾರುಕಟ್ಟೆ',
    category: 'market',
    area: 'Vinobanagar',
    lat: 13.9442,
    lng: 75.5468,
    aliases: ['vinobanagar', 'ವಿನೋಬನಗರ'],
  },
  {
    id: 'lm-kote',
    nameEn: 'Kote Sri Seetharama Anjaneya Temple',
    nameKn: 'ಕೋಟೆ ಶ್ರೀ ಸೀತಾರಾಮ ಆಂಜನೇಯ ದೇವಸ್ಥಾನ',
    category: 'temple',
    area: 'Kote Road',
    lat: 13.9195,
    lng: 75.5738,
    aliases: ['temple', 'anjaneya', 'kote', 'ದೇವಸ್ಥಾನ', 'ಕೋಟೆ'],
  },
  {
    id: 'lm-rto',
    nameEn: 'RTO Office Shivamogga',
    nameKn: 'ಪ್ರಾದೇಶಿಕ ಸಾರಿಗೆ ಕಚೇರಿ (ಆರ್‌ಟಿಒ) ಶಿವಮೊಗ್ಗ',
    category: 'govt',
    area: 'Savalanga Road',
    lat: 13.9465,
    lng: 75.5698,
    aliases: ['rto', 'transport office', 'ಆರ್‌ಟಿಒ', 'ಸಾರಿಗೆ ಕಚೇರಿ'],
  },
];

export const DEFAULT_SAVED_PLACES: SavedPlace[] = [
  { key: 'home', labelEn: 'Home', labelKn: 'ಮನೆ', landmarkId: 'lm-vidyanagar' },
  { key: 'hospital', labelEn: 'Hospital', labelKn: 'ಆಸ್ಪತ್ರೆ', landmarkId: 'lm-mcgann' },
  { key: 'bus_stand', labelEn: 'Bus Stand', labelKn: 'ಬಸ್ ನಿಲ್ದಾಣ', landmarkId: 'lm-ksrtc' },
  { key: 'railway', labelEn: 'Railway Station', labelKn: 'ರೈಲು ನಿಲ್ದಾಣ', landmarkId: 'lm-railway' },
];

export const EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    id: 'em-112',
    nameEn: 'National Emergency Response',
    nameKn: 'ರಾಷ್ಟ್ರೀಯ ತುರ್ತು ಸಹಾಯವಾಣಿ',
    number: '112',
    descriptionEn: 'Standard India police, ambulance & fire helpline (dial directly from your phone).',
    descriptionKn: 'ಪೊಲೀಸ್, ಆಂಬ್ಯುಲೆನ್ಸ್ ಮತ್ತು ಅಗ್ನಿಶಾಮಕ ಸಹಾಯಕ್ಕಾಗಿ ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ.',
    isOfficialHelpline: true,
  },
  {
    id: 'em-181',
    nameEn: 'Women Helpline',
    nameKn: 'ಮಹಿಳಾ ಸಹಾಯವಾಣಿ',
    number: '181',
    descriptionEn: '24x7 women safety and assistance helpline.',
    descriptionKn: '24x7 ಮಹಿಳಾ ಸುರಕ್ಷತೆ ಮತ್ತು ಸಹಾಯವಾಣಿ.',
    isOfficialHelpline: true,
  },
  {
    id: 'em-108',
    nameEn: 'Medical Ambulance',
    nameKn: 'ಆಂಬ್ಯುಲೆನ್ಸ್ ಸೇವೆ',
    number: '108',
    descriptionEn: 'Emergency medical transport.',
    descriptionKn: 'ತುರ್ತು ವೈದ್ಯಕೀಯ ಸಾಗಣೆ ಸೇವೆ.',
    isOfficialHelpline: true,
  },
  {
    id: 'em-demo-desk',
    nameEn: 'VahanaSetu Demo Helpdesk',
    nameKn: 'ವಾಹನಸೇತು ಮಾದರಿ ಸಹಾಯ ಕೇಂದ್ರ',
    number: '08182-220101',
    descriptionEn: 'Sample placeholder desk number for hackathon demo only (not a live authority line).',
    descriptionKn: 'ಹ್ಯಾಕಥಾನ್ ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ ಮಾದರಿ ದೂರವಾಣಿ ಸಂಖ್ಯೆ.',
    isOfficialHelpline: false,
  },
];

export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Multiply straight-line distance by 1.28 road-winding factor for realistic city estimate
  return Math.max(0.5, Number((R * c * 1.28).toFixed(2)));
}
