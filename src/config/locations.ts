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
