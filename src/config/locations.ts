export const LOCATION_HIERARCHY: Record<string, Record<string, string[]>> = {
  Sindh: {
    Karachi: [
      'Malir',
      'Clifton',
      'DHA',
      'Gulshan-e-Iqbal',
      'PECHS',
      'North Nazimabad',
      'Korangi',
      'Shah Faisal Town',
      'Saddar',
      'Orangi Town',
      'Kemari',
    ],
    Hyderabad: ['Latifabad', 'Qasimabad', 'Saddar', 'Hussainabad'],
    Sukkur: ['New Sukkur', 'Rohri', 'Barrage Colony', 'Military Road'],
    Larkana: ['Station Road', 'Sachanand', 'Bakrani Road'],
  },
  Punjab: {
    Lahore: ['Gulberg', 'DHA', 'Model Town', 'Johar Town', 'Bahria Town', 'Walled City'],
    Rawalpindi: ['Chaklala', 'Saddar', 'Bahria Town', 'Satellite Town', 'Murree Road'],
    Faisalabad: ['Peoples Colony', 'Madina Town', 'D Ground', 'Samanabad'],
    Multan: ['Cantt', 'Gulgasht Colony', 'Shah Rukn-e-Alam', 'Model Town'],
  },
  'Khyber Pakhtunkhwa': {
    Peshawar: ['Hayatabad', 'University Town', 'Saddar', 'Cantt'],
    Abbottabad: ['Jinnahabad', 'Mandian', 'Supply', 'Nawan Shehr'],
    Mardan: ['Sheikh Maltoon Town', 'Cantt', 'Par Hoti'],
    Swat: ['Mingora', 'Saidu Sharif', 'Kabal'],
  },
  Balochistan: {
    Quetta: ['Jinnah Town', 'Sariab Road', 'Satellite Town', 'Cantt'],
    Gwadar: ['New Town', 'Marine Drive', 'Sanghar'],
  },
  'Islamabad Capital Territory': {
    Islamabad: ['F-6', 'F-7', 'F-8', 'G-9', 'G-11', 'I-8', 'Bahria Enclave'],
  },
  'Gilgit-Baltistan': {
    Gilgit: ['Jutial', 'Danyor', 'Konodas'],
    Skardu: ['Skardu City', 'Hussainabad', 'Satpara Road'],
  },
  'Azad Jammu & Kashmir': {
    Muzaffarabad: ['Chattar', 'Chehla Bandi', 'Gojra'],
    Mirpur: ['Sector F-1', 'Sector C-1', 'Allama Iqbal Road'],
  },
};

export const PROVINCES = Object.keys(LOCATION_HIERARCHY);

export const ALL_AREAS_FLAT: string[] = Array.from(
  new Set(
    Object.values(LOCATION_HIERARCHY).flatMap((cities) =>
      Object.values(cities).flat()
    )
  )
);

export const LOCATION_COORDS: Record<string, [number, number]> = {
  // Karachi
  Malir: [24.8937, 67.2163],
  Clifton: [24.8138, 67.0299],
  DHA: [24.8007, 67.0644],
  'Gulshan-e-Iqbal': [24.9204, 67.0942],
  PECHS: [24.8719, 67.0598],
  'North Nazimabad': [24.9401, 67.0434],
  Korangi: [24.8358, 67.1526],
  'Shah Faisal Town': [24.8819, 67.1506],
  Saddar: [24.8607, 67.0243],
  'Orangi Town': [24.9472, 66.9885],
  Kemari: [24.8185, 66.9746],
  Karachi: [24.8607, 67.0011],
  // Other Sindh
  Hyderabad: [25.396, 68.3578],
  Sukkur: [27.7052, 68.8574],
  Larkana: [27.559, 68.212],
  Sindh: [25.8943, 68.5247],
  // Punjab
  Lahore: [31.5204, 74.3587],
  Rawalpindi: [33.5651, 73.0169],
  Faisalabad: [31.4504, 73.135],
  Multan: [30.1575, 71.5249],
  Punjab: [31.1704, 72.7097],
  // KP
  Peshawar: [34.0151, 71.5249],
  Abbottabad: [34.1688, 73.2215],
  Mardan: [34.1986, 72.0404],
  Swat: [35.2227, 72.4258],
  'Khyber Pakhtunkhwa': [34.9526, 72.3311],
  // Balochistan
  Quetta: [30.1798, 66.975],
  Gwadar: [25.1216, 62.3254],
  Balochistan: [28.4907, 65.0958],
  // ICT / GB / AJK
  Islamabad: [33.6844, 73.0479],
  'Islamabad Capital Territory': [33.6844, 73.0479],
  Gilgit: [35.9208, 74.308],
  Skardu: [35.2971, 75.6333],
  'Gilgit-Baltistan': [35.8026, 74.9832],
  Muzaffarabad: [34.37, 73.4711],
  Mirpur: [33.1484, 73.7518],
  'Azad Jammu & Kashmir': [33.9259, 73.781],
};

export function resolveLocationCoords({
  province,
  city,
  area,
}: {
  province?: string;
  city?: string;
  area?: string;
}): [number, number] | null {
  if (area && LOCATION_COORDS[area]) return LOCATION_COORDS[area];
  if (city && LOCATION_COORDS[city]) return LOCATION_COORDS[city];
  if (province && LOCATION_COORDS[province]) return LOCATION_COORDS[province];
  return null;
}
