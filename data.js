/* Starting content for the guide.
   Everything here becomes editable on the phone. When this file gets a new
   version number, only items the phone has never seen are added: edits and
   deletions made on the phone are never overwritten. */
window.SEED = {
  version: 1,
  trip: {
    start: '',
    end: '',
    homeTz: 'Europe/Rome',
    homeName: 'Italy',
  },
  items: [
    /* Flights and the hotel come from your private trip file. */
    /* ---------- Tickets and reservations ---------- */
    { id: 'tk-palace', sec: 'tickets', title: 'Forbidden City', zh: '故宫博物院', status: 'todo', date: '', time: '',
      opensDays: 7, opensTime: '20:00',
      fields: [['How to book', 'Official Palace Museum ticket site or its WeChat mini-program. Choose passport as the ID type.'], ['Price', 'Around ¥40 in winter (check when booking)'], ['Booking ref', ''], ['Closed', 'Mondays, except public holidays']],
      body: 'Tickets go on sale 7 days ahead at 20:00 Beijing time and popular days can sell out within minutes.\n\nEach person needs their own ticket booked with their passport number, and you must bring that same passport. Tickets are not refundable, so check the passport number before paying. No tickets at the gate.' },
    { id: 'tk-tam', sec: 'tickets', title: 'Tiananmen Square', zh: '天安门广场', status: 'todo', date: '', time: '',
      opensDays: 7, opensTime: '12:00',
      fields: [['How to book', 'WeChat mini-program "天安门广场预约参观". Set the ID type to passport.'], ['Price', 'Free'], ['Booking ref', '']],
      body: 'A real-name reservation is required, 1 to 7 days ahead. New dates open at 12:00 noon. If WeChat gives you trouble, ask the hotel to book it for you.\n\nSecurity lines can be long, so allow extra time.' },
    { id: 'tk-lama', sec: 'tickets', title: 'Lama Temple', zh: '雍和宫', status: 'todo', date: '', time: '', opensDays: '', opensTime: '',
      fields: [['How to book', 'Online, real-name with passport (official mini-program or Trip.com)'], ['Price', 'Around ¥25'], ['Booking ref', '']],
      body: 'Book a day or two ahead. Check the current rules when you book.' },
    { id: 'tk-heaven', sec: 'tickets', title: 'Temple of Heaven', zh: '天坛公园', status: 'todo', date: '', time: '', opensDays: '', opensTime: '',
      fields: [['How to book', 'Online with passport (official mini-program or Trip.com)'], ['Ticket type', 'Get the combined ticket to enter the halls'], ['Booking ref', '']],
      body: '' },
    { id: 'tk-summer', sec: 'tickets', title: 'Summer Palace', zh: '颐和园', status: 'todo', date: '', time: '', opensDays: '', opensTime: '',
      fields: [['How to book', 'Online with passport (official mini-program or Trip.com)'], ['Ticket type', 'Combined ticket if you want the inner sites'], ['Booking ref', '']],
      body: '' },
    { id: 'tk-wall', sec: 'tickets', title: 'Great Wall trip', zh: '长城', status: 'todo', date: '', time: '', opensDays: 15, opensTime: '',
      fields: [['Section', 'Mutianyu or Badaling (see Explore → Great Wall)'], ['Train to Badaling', 'Book on 12306 or Trip.com with passport. Sales open about 15 days ahead.'], ['Mutianyu', 'Entry and cable car tickets online or on site; tour bus or driver to get there'], ['Booking ref', '']],
      body: 'Edit this ticket once you choose a section.' },

    /* ---------- Documents (photos stored only on this phone) ---------- */
    { id: 'doc-pass-1', sec: 'docs', kind: 'photo', title: 'Passport 1', sub: 'Photo page', fields: [], body: '' },
    { id: 'doc-pass-2', sec: 'docs', kind: 'photo', title: 'Passport 2', sub: 'Photo page', fields: [], body: '' },
    { id: 'doc-entry', sec: 'docs', title: 'Entry rules for Italians', sub: 'No visa needed for this trip',
      fields: [['Visa-free stay', 'Up to 30 days, tourism'], ['Valid until', 'Policy extended to 31 Dec 2028'], ['Arrival card', 'Fill online before landing (free): s.nia.gov.cn/ArrivalCardFillingPC/ or the NIA 12367 app. Paper cards also at the airport.']],
      body: 'Only use the official NIA site for the arrival card. Fake sites charge fees.' },

    /* ---------- Arrival day (a real sequence) ---------- */
    { id: 'ar-1', sec: 'arrival', title: 'Before landing', sub: 'Arrival card',
      fields: [['Where', 's.nia.gov.cn/ArrivalCardFillingPC/ or the NIA 12367 app']], body: 'Fill it in before the trip or on the plane\'s Wi-Fi. It is free. You can also fill a paper card at immigration.' },
    { id: 'ar-2', sec: 'arrival', title: 'Immigration and bags', sub: 'About 45 to 75 min', fields: [], body: 'Have passports and the hotel address ready.' },
    { id: 'ar-3', sec: 'arrival', title: 'Airport Express', zh: '机场快轨', sub: 'First train about 06:20 from T3, 06:35 from T2',
      fields: [['Direction', 'To Dongzhimen 东直门 (last stop)'], ['Fare', '¥25 each'], ['Pay', 'Ticket machine, or Alipay transit QR code'], ['Ride', 'About 20 to 25 min'], ['Frequency', 'About every 15 min early morning']],
      body: 'Follow the signs from arrivals. If you are early, there is coffee near the station.' },
    { id: 'ar-4', sec: 'arrival', title: 'Change at Dongzhimen', zh: '东直门', sub: 'Line 2 or Line 13 into the city',
      fields: [['Line 2', 'The loop line around the old city'], ['Fare', 'About ¥3 to 6, paid separately']],
      body: 'The transfer is a long walk inside the station. Lines get crowded after about 07:30.' },
    { id: 'ar-5', sec: 'arrival', title: 'Walk to the hotel', sub: 'From the nearest station',
      fields: [['Station', ''], ['Exit', ''], ['Landmark', '']],
      body: 'Ask the hotel for directions before you fly and add them here.' },
    { id: 'ar-6', sec: 'arrival', title: 'At the hotel', sub: 'Drop your bags', fields: [], body: 'Check-in is usually 14:00. If you arrive early, ask for early check-in or luggage storage.' },
    /* ---------- Departure day ---------- */
    { id: 'dp-1', sec: 'departure', title: 'Leave the hotel', sub: 'About 3.5 h before an international flight',
      fields: [['Be at the airport', '3 h before departure']], body: 'Weekday rush hour runs until about 09:00, so leave early or take a taxi.' },
    { id: 'dp-2', sec: 'departure', title: 'Subway to Dongzhimen', sub: 'Line 2 from the hotel area', fields: [], body: '' },
    { id: 'dp-3', sec: 'departure', title: 'Airport Express to the airport', sub: 'About 20 to 25 min, ¥25 each', fields: [], body: 'Check which terminal your flight uses. The train stops at T3 first, then T2.' },
    { id: 'dp-4', sec: 'departure', title: 'Taxi instead', sub: 'About 45 to 60 min on a weekday morning', fields: [['Terminal 3', '首都机场3号航站楼'], ['Terminal 2', '首都机场2号航站楼']], body: '' },
    /* ---------- Getting around ---------- */
    { id: 'mv-taxi', sec: 'move', title: 'Taxi from the airport', sub: 'If you land before the trains run',
      fields: [['Where', 'Official taxi rank outside arrivals, follow the 出租车 Taxi signs'], ['Cost', 'Roughly ¥100 to 130 plus toll (estimate)'], ['Time', 'About 35 to 45 min early morning'], ['Didi', 'Ride-hailing app, works with Alipay']],
      body: 'Use only the official queue and make sure the meter is on. Show the driver the hotel address.' },
    { id: 'mv-st-1', sec: 'move', title: 'Beijing Railway Station', zh: '北京站', sub: 'Line 2',
      fields: [['Good for', 'Airport Express (via Dongzhimen), Qianmen, Lama Temple, Drum Tower']], body: '' },
    { id: 'mv-st-2', sec: 'move', title: 'Jianguomen', zh: '建国门', sub: 'Lines 1 and 2',
      fields: [['Good for', 'Line 1 straight to Wangfujing and Tiananmen East']], body: '' },
    { id: 'mv-rush', sec: 'move', title: 'Rush hours', sub: '07:30 to 09:00 and 17:30 to 19:00',
      fields: [], body: 'Avoid the subway with luggage at these times. Weekends and the New Year holiday (1 Jan) are calmer in the morning but busy at the sights.' },
    { id: 'mv-pay', sec: 'move', title: 'Paying and security', sub: 'Subway tips',
      fields: [['Pay', 'Alipay transit QR code, or ticket machines (passport may be needed)'], ['Security', 'Bags are scanned at every station']], body: '' },

    /* ---------- Taxi phrases ---------- */
    { id: 'ph-1', sec: 'phrases', title: 'Please take me to this address', zh: '请带我去这个地址', sub: 'Qǐng dài wǒ qù zhège dìzhǐ', fields: [['Italiano', 'Mi porti a questo indirizzo, per favore']], body: '' },
    { id: 'ph-2', sec: 'phrases', title: 'Please use the meter', zh: '请打表', sub: 'Qǐng dǎ biǎo', fields: [['Italiano', 'Usi il tassametro, per favore']], body: '' },
    { id: 'ph-3', sec: 'phrases', title: 'Please stop here', zh: '请在这里停车', sub: 'Qǐng zài zhèlǐ tíngchē', fields: [['Italiano', 'Si fermi qui, per favore']], body: '' },
    { id: 'ph-4', sec: 'phrases', title: 'How much is it?', zh: '多少钱?', sub: 'Duōshǎo qián?', fields: [['Italiano', 'Quanto costa?']], body: '' },
    { id: 'ph-5', sec: 'phrases', title: 'Airport Terminal 3, please', zh: '请去首都机场3号航站楼', sub: 'Qǐng qù Shǒudū jīchǎng sān hào hángzhànlóu', fields: [['Italiano', 'Aeroporto, Terminal 3, per favore']], body: '' },
    { id: 'ph-6', sec: 'phrases', title: 'I don\'t speak Chinese', zh: '我不会说中文', sub: 'Wǒ bú huì shuō Zhōngwén', fields: [['Italiano', 'Non parlo cinese']], body: '' },
    { id: 'ph-7', sec: 'phrases', title: 'Please take us to a hospital', zh: '请带我们去医院', sub: 'Qǐng dài wǒmen qù yīyuàn', fields: [['Italiano', 'Ci porti in ospedale, per favore']], body: '' },

    /* ---------- Places ---------- */
    { id: 'pl-palace', sec: 'places', cat: 'sights', title: 'Forbidden City', zh: '故宫', sub: 'About 20 min',
      fields: [['Route', 'Line 1 from Jianguomen to Tiananmen East (3 stops)'], ['Winter hours', 'About 08:30 to 16:30, closed Mondays'], ['Booking', 'Required, 7 days ahead at 20:00 (see Tickets)']],
      body: 'Enter from the south (Meridian Gate), leave by the north gate and climb Jingshan Park for the view over the roofs.' },
    { id: 'pl-tam', sec: 'places', cat: 'sights', title: 'Tiananmen Square', zh: '天安门广场', sub: 'About 20 min',
      fields: [['Route', 'Line 1 to Tiananmen East'], ['Booking', 'Free reservation, 1 to 7 days ahead']], body: '' },
    { id: 'pl-jingshan', sec: 'places', cat: 'sights', title: 'Jingshan Park', zh: '景山公园', sub: 'Next to the Forbidden City',
      fields: [['Route', 'Walk out of the Forbidden City north gate'], ['Tip', 'Best view of the palace, go before sunset']], body: '' },
    { id: 'pl-heaven', sec: 'places', cat: 'sights', title: 'Temple of Heaven', zh: '天坛', sub: 'About 20 to 25 min',
      fields: [['Route', 'Line 2 to Chongwenmen, then Line 5 to Tiantandongmen'], ['Tip', 'Go early to see locals exercising in the park']], body: '' },
    { id: 'pl-lama', sec: 'places', cat: 'sights', title: 'Lama Temple', zh: '雍和宫', sub: 'About 20 min',
      fields: [['Route', 'Line 2 to Yonghegong (5 stops)'], ['Booking', 'Real-name, online']], body: '' },
    { id: 'pl-qianmen', sec: 'places', cat: 'sights', title: 'Qianmen and Dashilan', zh: '前门大街 / 大栅栏', sub: 'About 15 min',
      fields: [['Route', 'Line 2 to Qianmen (2 stops)']], body: 'Old shopping streets and snack shops, right south of Tiananmen.' },
    { id: 'pl-wfj', sec: 'places', cat: 'sights', title: 'Wangfujing', zh: '王府井', sub: 'About 10 to 25 min',
      fields: [['Route', 'Line 1 from Jianguomen (2 stops), or walk about 2 km']], body: '' },
    { id: 'pl-gulou', sec: 'places', cat: 'sights', title: 'Drum Tower and hutongs', zh: '鼓楼 / 南锣鼓巷', sub: 'About 25 min',
      fields: [['Route', 'Line 2 to Gulou Dajie (7 stops)']], body: 'Walk the lanes between the Drum Tower, Nanluoguxiang and Houhai.' },
    { id: 'pl-summer', sec: 'places', cat: 'sights', title: 'Summer Palace', zh: '颐和园', sub: 'About 50 to 60 min',
      fields: [['Route', 'Line 2 to Xizhimen, then Line 4 to Beigongmen'], ['Tip', 'In a cold spell the lake freezes and people skate on it']], body: '' },
    { id: 'pl-798', sec: 'places', cat: 'sights', title: '798 Art District', zh: '798艺术区', sub: 'About 35 to 45 min',
      fields: [['Route', 'Taxi or Didi is easiest']], body: '' },
    { id: 'pl-observatory', sec: 'places', cat: 'sights', title: 'Ancient Observatory', zh: '北京古观象台', sub: 'Walk, about 10 to 15 min',
      fields: [['Where', 'Next to Jianguomen station']], body: '' },

    { id: 'pl-mutianyu', sec: 'places', cat: 'wall', title: 'Mutianyu', zh: '慕田峪长城', sub: 'About 1.5 to 2 h each way',
      fields: [['Getting there', 'Tourist bus from Dongzhimen, a tour, or a private driver / Didi'], ['Winter hours', 'About 08:00 to 17:00, last tickets 16:30 (16 Nov to 15 Mar)'], ['Note', 'Cable car can close in ice or strong wind']],
      body: 'Quieter and prettier than Badaling. Dress very warmly: it is colder and windier than the city.' },
    { id: 'pl-badaling', sec: 'places', cat: 'wall', title: 'Badaling', zh: '八达岭长城', sub: 'About 1.5 h door to door',
      fields: [['Getting there', 'High-speed train from Qinghe or Beijing North to Badaling Great Wall station, about 20 to 25 min'], ['Train tickets', '12306 or Trip.com with passport, about 15 days ahead']],
      body: 'The easiest section by public transport, but the busiest.' },

    { id: 'pl-houhai', sec: 'places', cat: 'night', title: 'Houhai and Shichahai', zh: '后海 / 什刹海', sub: 'About 25 min',
      fields: [['Route', 'Line 2 to Gulou Dajie, or Line 8 to Shichahai'], ['Winter', 'The lakes usually become ice rinks from late December']],
      body: 'Lakeside bars and lights in the evening.' },
    { id: 'pl-qianmen-n', sec: 'places', cat: 'night', title: 'Qianmen at night', zh: '前门大街', sub: 'About 15 min',
      fields: [['Route', 'Line 2 to Qianmen']], body: 'The old street and gate are lit up after dark.' },
    { id: 'pl-wfj-n', sec: 'places', cat: 'night', title: 'Wangfujing', zh: '王府井', sub: 'About 10 to 25 min', fields: [['Route', 'Line 1 from Jianguomen']], body: 'Shopping and food halls open late.' },
    { id: 'pl-sanlitun', sec: 'places', cat: 'night', title: 'Sanlitun', zh: '三里屯', sub: 'About 20 min by taxi', fields: [['Route', 'Taxi, or Line 10 to Tuanjiehu']], body: 'Bars and restaurants, popular with foreigners. New Year\'s Eve is busy here.' },

    /* ---------- Emergency ---------- */
    { id: 'sos-110', sec: 'sos', title: 'Police', zh: '110', fields: [['Call', 'tel:110']], body: '' },
    { id: 'sos-120', sec: 'sos', title: 'Ambulance', zh: '120', fields: [['Call', 'tel:120']], body: '' },
    { id: 'sos-119', sec: 'sos', title: 'Fire', zh: '119', fields: [['Call', 'tel:119']], body: '' },
    { id: 'sos-122', sec: 'sos', title: 'Traffic accident', zh: '122', fields: [['Call', 'tel:122']], body: '' },

    { id: 'emb-it', sec: 'embassy', title: 'Embassy of Italy', zh: '意大利驻华大使馆\n朝阳区\n三里屯东二街2号', sub: '2 San Li Tun Dong Er Jie, Chaoyang',
      fields: [['Emergency (Italians, out of hours)', 'tel:+8613901032957'], ['Switchboard', 'tel:+861085327600'], ['Consular office', 'tel:+861085327679'], ['Consular email', 'consolare.pechino@esteri.it'], ['Website', 'https://ambpechino.esteri.it']],
      body: 'The emergency number is only for real emergencies such as a lost passport, arrest or serious accident, when the embassy is closed. Office hours are Monday to Friday; the consular desk works by appointment.' },

    { id: 'hosp-pumch', sec: 'hospitals', title: 'Peking Union Medical College Hospital', zh: '北京协和医院\n东城区帅府园1号', sub: 'Closest, about 2 to 3 km. International department.',
      fields: [['International appointments', 'tel:+861069156699'], ['Emergency', 'tel:+861069155288'], ['Email', 'ims@pumch.cn']],
      body: 'Public hospital with an English-speaking international medical services department. Check the numbers before you travel.' },
    { id: 'hosp-ufh', sec: 'hospitals', title: 'Beijing United Family Hospital', zh: '北京和睦家医院\n朝阳区将台路2号', sub: 'Private, international staff',
      fields: [['Emergency', 'tel:+861059277120'], ['Service line', 'tel:4008919191']],
      body: 'Expensive but fully international. Your travel insurance may cover it; call the insurer first if you can.' },

    /* ---------- Practical ---------- */
    { id: 'info-power', sec: 'info', title: 'Power plugs', sub: '220 V, 50 Hz',
      fields: [['Plug types', 'A, C and I'], ['From Italy', 'Two-pin Europlug (C) usually fits. Italian three-pin (L) and Schuko need an adapter.']], body: 'Bring one universal adapter and a power bank with a clear capacity label.' },
    { id: 'info-weather', sec: 'info', title: 'Weather, late Dec and early Jan', sub: 'Cold, dry and usually sunny',
      fields: [['Day', 'Around 0 to 3 °C'], ['Night', 'Around −8 to −10 °C'], ['Wind', 'Feels much colder, especially at the Great Wall'], ['Air', 'Check the air quality (AQI) and wear a mask on bad days']], body: 'Typical values, not a forecast.' },

    /* ---------- Packing list ---------- */
    ...[
      'Passports (valid, both)', 'Printed hotel address in Chinese', 'Down jacket', 'Thermal layers', 'Hat, gloves, scarf', 'Warm, comfortable shoes',
      'Universal plug adapter', 'Power bank', 'Phone charger and cables', 'Lip balm and hand cream', 'Tissues and hand sanitizer', 'Face masks (smog)',
      'Personal medicines', 'Some euros to change / some yuan', 'Alipay set up with a card', 'eSIM or roaming plan', 'Offline maps downloaded', 'Travel insurance details',
    ].map((t, i) => ({ id: 'pk-' + (i + 1), sec: 'pack', kind: 'check', title: t, done: false, fields: [], body: '' })),

    /* ---------- Notes ---------- */
    { id: 'note-1', sec: 'notes', title: 'Ideas', sub: '', fields: [], body: 'Write anything here: restaurants to try, things to buy, plans for New Year\'s Eve.' },
  ],
};
