// Hebel-Labor – Biomechanik-Modul für Jumyō Stark Prinzip. Erzeugt aus quellcode (engine.js, app.js). Läuft offline.
(()=>{
const CATALOG=[{"id":"gym80-3001","b":"Gym80","s":"Sygnum","nr":"3001","n":"Beinstrecker","t":"S","u":"https://gym80.de/produkt/3001/","mg":["Beine"],"m":"single","p":{"m":"legext","res":"cam"},"g":"Beinstrecker & -beuger"},{"id":"gym80-3002","b":"Gym80","s":"Sygnum","nr":"3002","n":"Beinbeuger Liegend","t":"S","u":"https://gym80.de/produkt/3002/","mg":["Beinbeuger","Beine"],"m":"single","p":{"m":"legcurl_prone","res":"cam"},"g":"Beinstrecker & -beuger"},{"id":"gym80-3003","b":"Gym80","s":"Sygnum","nr":"3003","n":"Beinbeuger Sitzend","t":"S","u":"https://gym80.de/produkt/3003/","mg":["Beinbeuger","Beine"],"m":"single","p":{"m":"legcurl_seated","res":"cam"},"g":"Beinstrecker & -beuger"},{"id":"gym80-3004","b":"Gym80","s":"Sygnum","nr":"3004","n":"Gluteus Kick Kniend","t":"S","u":"https://gym80.de/produkt/3004/","mg":["Gluteus"],"m":"single","p":{"m":"glutekick","res":"cam"},"g":"Gesäß & Hüfte"},{"id":"gym80-3005","b":"Gym80","s":"Sygnum","nr":"3005","n":"Gluteus Kick Radial","t":"S","u":"https://gym80.de/produkt/3005/","mg":["Gluteus"],"m":"single","p":{"m":"glutekick","res":"cam"},"g":"Gesäß & Hüfte"},{"id":"gym80-3006","b":"Gym80","s":"Sygnum","nr":"3006","n":"Kickmaschine","t":"S","u":"https://gym80.de/produkt/3006/","mg":["Abduktoren","Adduktoren","Gluteus"],"m":null,"p":null,"g":null},{"id":"gym80-3007","b":"Gym80","s":"Sygnum","nr":"3007","n":"Rückenstrecker","t":"S","u":"https://gym80.de/produkt/3007/","mg":["Rücken","Rückenstrecker"],"m":"single","p":{"m":"backext","res":"cam"},"g":"Rumpf"},{"id":"gym80-3008","b":"Gym80","s":"Sygnum","nr":"3008","n":"Klappsitz","t":"S","u":"https://gym80.de/produkt/3008/","mg":["Core","Gerade Bauchmuskulatur"],"m":null,"p":null,"g":null},{"id":"gym80-3010","b":"Gym80","s":"Sygnum","nr":"3010","n":"Bizepsmaschine","t":"S","u":"https://gym80.de/produkt/3010/","mg":["Arme","Bizeps"],"m":"single","p":{"m":"biceps","res":"cam"},"g":"Arme"},{"id":"gym80-3011","b":"Gym80","s":"Sygnum","nr":"3011","n":"Trizepsmaschine","t":"S","u":"https://gym80.de/produkt/3011/","mg":["Arme","Trizeps"],"m":"single","p":{"m":"triceps","res":"cam"},"g":"Arme"},{"id":"gym80-3012n","b":"Gym80","s":"Sygnum","nr":"3012N","n":"Überzugmaschine","t":"S","u":"https://gym80.de/produkt/3012n/","mg":["Brust","Latissimus"],"m":"single","p":{"m":"pullover","res":"cam"},"g":"Rücken ziehen"},{"id":"gym80-3013","b":"Gym80","s":"Sygnum","nr":"3013","n":"Beinbeuger Stehend","t":"S","u":"https://gym80.de/produkt/3013/","mg":["Beinbeuger","Beine"],"m":"single","p":{"m":"legcurl_standing","res":"cam"},"g":"Beinstrecker & -beuger"},{"id":"gym80-3014","b":"Gym80","s":"Sygnum","nr":"3014","n":"Brustmaschine","t":"S","u":"https://gym80.de/produkt/3014/","mg":["Brust"],"m":null,"p":null,"g":null},{"id":"gym80-3016","b":"Gym80","s":"Sygnum","nr":"3016","n":"Brustpresse","t":"S","u":"https://gym80.de/produkt/3016/","mg":["Brust"],"m":"pushpull","p":{"back":15,"pa":0,"res":"stack"},"g":"Brust"},{"id":"gym80-3017","b":"Gym80","s":"Sygnum","nr":"3017","n":"Klimmzug-Barrenmaschine","t":"S","u":"https://gym80.de/produkt/3017/","mg":["Arme","Brust","Latissimus","Rücken","Trizeps"],"m":null,"p":null,"g":null},{"id":"gym80-3018","b":"Gym80","s":"Sygnum","nr":"3018","n":"Wadenmaschine Stehend","t":"S","u":"https://gym80.de/produkt/3018/","mg":["Beine","Waden"],"m":"single","p":{"m":"calf_stand","res":"stack"},"g":"Waden"},{"id":"gym80-3020","b":"Gym80","s":"Sygnum","nr":"3020","n":"Rückenzugmaschine","t":"S","u":"https://gym80.de/produkt/3020/","mg":["Latissimus","Rücken"],"m":"pushpull","p":{"back":10,"pa":75,"pull":1,"res":"stack"},"g":"Rücken ziehen"},{"id":"gym80-3021","b":"Gym80","s":"Sygnum","nr":"3021","n":"Butterfly mit Pads","t":"S","u":"https://gym80.de/produkt/3021/","mg":["Brust"],"m":"single","p":{"m":"fly","res":"cam"},"g":"Brust"},{"id":"gym80-3022","b":"Gym80","s":"Sygnum","nr":"3022","n":"Butterfly","t":"S","u":"https://gym80.de/produkt/3022/","mg":["Brust"],"m":"single","p":{"m":"fly","res":"cam"},"g":"Brust"},{"id":"gym80-3023n","b":"Gym80","s":"Sygnum","nr":"3023N","n":"Schrägbank","t":"S","u":"https://gym80.de/produkt/3023n/","mg":["Brust","Obere Brust"],"m":"pushpull","p":{"back":25,"pa":35,"res":"stack"},"g":"Brust"},{"id":"gym80-3025","b":"Gym80","s":"Sygnum","nr":"3025","n":"Butterfly Reverse","t":"S","u":"https://gym80.de/produkt/3025/","mg":["Hintere Schulter","Rücken","Schulter","Trapez"],"m":"single","p":{"m":"revfly","res":"cam"},"g":"Schulter"},{"id":"gym80-3027","b":"Gym80","s":"Sygnum","nr":"3027","n":"Wadenpresse Sitzend","t":"S","u":"https://gym80.de/produkt/3027/","mg":["Beine","Waden"],"m":"single","p":{"m":"calf_seat","res":"stack"},"g":"Waden"},{"id":"gym80-3028","b":"Gym80","s":"Sygnum","nr":"3028","n":"Abduktionsmaschine","t":"S","u":"https://gym80.de/produkt/3028/","mg":["Abduktoren","Gluteus"],"m":"single","p":{"m":"abd","res":"cam"},"g":"Gesäß & Hüfte"},{"id":"gym80-3029","b":"Gym80","s":"Sygnum","nr":"3029","n":"Adduktionsmaschine","t":"S","u":"https://gym80.de/produkt/3029/","mg":["Adduktoren","Gluteus"],"m":"single","p":{"m":"add","res":"cam"},"g":"Gesäß & Hüfte"},{"id":"gym80-3030","b":"Gym80","s":"Sygnum","nr":"3030","n":"Beinpresse Sitzend","t":"S","u":"https://gym80.de/produkt/3030/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":10,"back":60,"u":8,"res":"stack"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-3031","b":"Gym80","s":"Sygnum","nr":"3031","n":"Beinpresse Liegend","t":"S","u":"https://gym80.de/produkt/3031/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":0,"back":12,"u":8,"res":"stack"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-3032","b":"Gym80","s":"Sygnum","nr":"3032","n":"Schulterpresse","t":"S","u":"https://gym80.de/produkt/3032/","mg":["Schulter"],"m":"pushpull","p":{"back":8,"pa":78,"res":"stack"},"g":"Schulter"},{"id":"gym80-3034","b":"Gym80","s":"Sygnum","nr":"3034","n":"Klappsitz Liegend","t":"S","u":"https://gym80.de/produkt/3034/","mg":["Bauch","Core"],"m":null,"p":null,"g":null},{"id":"gym80-3036","b":"Gym80","s":"Sygnum","nr":"3036","n":"Dipmaschine","t":"S","u":"https://gym80.de/produkt/3036/","mg":["Arme","Trizeps"],"m":null,"p":null,"g":null},{"id":"gym80-3037","b":"Gym80","s":"Sygnum","nr":"3037","n":"Bauchmuskelmaschine","t":"S","u":"https://gym80.de/produkt/3037/","mg":["Core","Gerade Bauchmuskulatur"],"m":"single","p":{"m":"crunch","res":"cam"},"g":"Rumpf"},{"id":"gym80-3038","b":"Gym80","s":"Sygnum","nr":"3038","n":"Rückenstrecker","t":"S","u":"https://gym80.de/produkt/3038/","mg":["Rücken","Rückenstrecker"],"m":"single","p":{"m":"backext","res":"cam"},"g":"Rumpf"},{"id":"gym80-3039","b":"Gym80","s":"Sygnum","nr":"3039","n":"Rudermaschine ohne Brustpolster","t":"S","u":"https://gym80.de/produkt/3039/","mg":["Rücken"],"m":"pushpull","p":{"back":0,"pa":0,"pull":1,"res":"stack"},"g":"Rücken ziehen"},{"id":"gym80-3040","b":"Gym80","s":"Sygnum","nr":"3040","n":"Rudermaschine","t":"S","u":"https://gym80.de/produkt/3040/","mg":["Rücken"],"m":"pushpull","p":{"back":-12,"pa":0,"pull":1,"res":"stack"},"g":"Rücken ziehen"},{"id":"gym80-3047","b":"Gym80","s":"Sygnum","nr":"3047","n":"Iso Lat","t":"S","u":"https://gym80.de/produkt/3047/","mg":["Latissimus","Rücken"],"m":"pushpull","p":{"back":10,"pa":88,"pull":1,"res":"stack","arc":{"R":1.0,"hint":[1,0]}},"g":"Rücken ziehen"},{"id":"gym80-3050","b":"Gym80","s":"Sygnum","nr":"3050","n":"Seithebemaschine","t":"S","u":"https://gym80.de/produkt/3050/","mg":["Schulter"],"m":"single","p":{"m":"latraise","res":"cam"},"g":"Schulter"},{"id":"gym80-3069","b":"Gym80","s":"Sygnum","nr":"3069","n":"Stehende Abduktion","t":"S","u":"https://gym80.de/produkt/3069/","mg":["Abduktoren","Gluteus"],"m":"single","p":{"m":"abd","res":"cam"},"g":"Gesäß & Hüfte"},{"id":"gym80-3071","b":"Gym80","s":"Sygnum","nr":"3071","n":"Unterarmmaschine","t":"S","u":"https://gym80.de/produkt/3071/","mg":["Arme","Unterarme"],"m":null,"p":null,"g":null},{"id":"gym80-3094","b":"Gym80","s":"Sygnum","nr":"3094","n":"Donkey Calf Raise","t":"S","u":"https://gym80.de/produkt/3094/","mg":["Beine"],"m":"single","p":{"m":"calf_stand","res":"stack","donkey":1},"g":"Waden"},{"id":"gym80-3095","b":"Gym80","s":"Sygnum","nr":"3095","n":"Trizeps Überkopf","t":"S","u":"https://gym80.de/produkt/3095/","mg":["Arme","Trizeps"],"m":"single","p":{"m":"triceps_over","res":"cam"},"g":"Arme"},{"id":"gym80-3096","b":"Gym80","s":"Sygnum","nr":"3096","n":"Nackendrückmaschine","t":"S","u":"https://gym80.de/produkt/3096/","mg":["Schulter"],"m":"pushpull","p":{"back":0,"pa":92,"res":"stack"},"g":"Schulter"},{"id":"gym80-3097","b":"Gym80","s":"Sygnum","nr":"3097","n":"Inner Chest Press","t":"S","u":"https://gym80.de/produkt/3097/","mg":["Brust"],"m":"pushpull","p":{"back":15,"pa":-5,"res":"stack"},"g":"Brust"},{"id":"gym80-3098","b":"Gym80","s":"Sygnum","nr":"3098","n":"Bizeps Horizontal","t":"S","u":"https://gym80.de/produkt/3098/","mg":["Brust"],"m":null,"p":null,"g":null},{"id":"gym80-3099","b":"Gym80","s":"Sygnum","nr":"3099","n":"Seithebemaschine Stehend","t":"S","u":"https://gym80.de/produkt/3099/","mg":["Schulter"],"m":"single","p":{"m":"latraise","res":"cam"},"g":"Schulter"},{"id":"gym80-3121","b":"Gym80","s":"Sygnum","nr":"3121","n":"Brustmaschine Stehend","t":"S","u":"https://gym80.de/produkt/3121/","mg":["Brust"],"m":null,"p":null,"g":null},{"id":"gym80-3123","b":"Gym80","s":"Sygnum","nr":"3123","n":"Beinstrecker Liegend mit verstellbarer Rückenlehne","t":"S","u":"https://gym80.de/produkt/3123/","mg":["Beine"],"m":"single","p":{"m":"legext","res":"cam","back":45},"g":"Beinstrecker & -beuger"},{"id":"gym80-3124","b":"Gym80","s":"Sygnum","nr":"3124","n":"Crunchmaschine","t":"S","u":"https://gym80.de/produkt/3124/","mg":["Bauch","Core"],"m":"single","p":{"m":"crunch","res":"cam"},"g":"Rumpf"},{"id":"gym80-3225","b":"Gym80","s":"Sygnum","nr":"3225","n":"Rotationsmaschine","t":"S","u":"https://gym80.de/produkt/3225/","mg":["Core","Seitliche Bauchmuskulatur"],"m":null,"p":null,"g":null},{"id":"gym80-4416","b":"Gym80","s":"Sygnum","nr":"4416","n":"Bootymizer","t":"S","u":"https://gym80.de/produkt/4416/","mg":["Gluteus"],"m":"hipthrust","p":{"machine":1},"g":"Gesäß & Hüfte"},{"id":"gym80-5001","b":"Gym80","s":"Sygnum","nr":"5001","n":"Innovation Beinpresse","t":"S","u":"https://gym80.de/produkt/5001/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":10,"back":60,"u":8,"res":"stack"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-5002","b":"Gym80","s":"Sygnum","nr":"5002","n":"Innovation Gluteusmaschine","t":"S","u":"https://gym80.de/produkt/5002/","mg":["Gluteus"],"m":"hipthrust","p":{"machine":1},"g":"Gesäß & Hüfte"},{"id":"gym80-5003","b":"Gym80","s":"Sygnum","nr":"5003","n":"Innovation Rudermaschine","t":"S","u":"https://gym80.de/produkt/5003/","mg":["Beine","Gluteus","Rücken"],"m":null,"p":null,"g":null},{"id":"gym80-5006","b":"Gym80","s":"Sygnum","nr":"5006","n":"Innovation Multistreckmaschine","t":"S","u":"https://gym80.de/produkt/5006/","mg":["Beine","Gluteus","Rücken","Rückenstrecker"],"m":null,"p":null,"g":null},{"id":"gym80-5101","b":"Gym80","s":"Sygnum Cable Art","nr":"5101","n":"Cable Art Nr. 1 – Schulter & Rücken+","t":"S","u":"https://gym80.de/produkt/5101/","mg":["Rücken","Schulter"],"m":null,"p":null,"g":null},{"id":"gym80-5102","b":"Gym80","s":"Sygnum Cable Art","nr":"5102","n":"Cable Art Nr. 2 – Latissimus & Trapezius+","t":"S","u":"https://gym80.de/produkt/5102/","mg":["Rücken"],"m":null,"p":null,"g":null},{"id":"gym80-5103","b":"Gym80","s":"Sygnum Cable Art","nr":"5103","n":"Cable Art Nr. 3 – Brust & Schulter+","t":"S","u":"https://gym80.de/produkt/5103/","mg":["Brust","Schulter"],"m":null,"p":null,"g":null},{"id":"gym80-5104","b":"Gym80","s":"Sygnum Cable Art","nr":"5104","n":"Cable Art Nr. 4 – Bizeps & Trizeps+","t":"S","u":"https://gym80.de/produkt/5104/","mg":["Arme"],"m":null,"p":null,"g":null},{"id":"gym80-5105","b":"Gym80","s":"Sygnum Cable Art","nr":"5105","n":"Cable Art Nr. 5 – Oberkörper","t":"S","u":"https://gym80.de/produkt/5105/","mg":["Arme","Bauch","Brust","Core","Schulter"],"m":null,"p":null,"g":null},{"id":"gym80-5106","b":"Gym80","s":"Sygnum Cable Art","nr":"5106","n":"Cable Art Nr. 6 – Beine","t":"S","u":"https://gym80.de/produkt/5106/","mg":["Beine","Gluteus"],"m":null,"p":null,"g":null},{"id":"gym80-5011","b":"Gym80","s":"Sygnum Combo","nr":"5011","n":"Abduktion und Adduktion Combo","t":"S","u":"https://gym80.de/produkt/5011/","mg":["Abduktoren","Adduktoren","Gluteus"],"m":null,"p":null,"g":null},{"id":"gym80-5012","b":"Gym80","s":"Sygnum Combo","nr":"5012","n":"Bauch und Rücken Combo","t":"S","u":"https://gym80.de/produkt/5012/","mg":["Core","Gerade Bauchmuskulatur","Rücken","Rückenstrecker"],"m":null,"p":null,"g":null},{"id":"gym80-5013","b":"Gym80","s":"Sygnum Combo","nr":"5013","n":"Beinbeuger und Beinstrecker Combo","t":"S","u":"https://gym80.de/produkt/5013/","mg":["Beine"],"m":null,"p":null,"g":null},{"id":"gym80-5014","b":"Gym80","s":"Sygnum Combo","nr":"5014","n":"Butterfly und Butterfly Reverse Combo","t":"S","u":"https://gym80.de/produkt/5014/","mg":["Brust","Rücken","Schulter","Trapez"],"m":null,"p":null,"g":null},{"id":"gym80-5015","b":"Gym80","s":"Sygnum Combo","nr":"5015","n":"Schulter und Latzug Combo","t":"S","u":"https://gym80.de/produkt/5015/","mg":["Latissimus","Rücken","Schulter"],"m":null,"p":null,"g":null},{"id":"gym80-3041","b":"Gym80","s":"Sygnum Dual","nr":"3041","n":"Brustpresse Dual","t":"S","u":"https://gym80.de/produkt/3041/","mg":["Brust"],"m":"pushpull","p":{"back":15,"pa":0,"res":"stack","arc":{"R":1.0,"hint":[0,1]}},"g":"Brust"},{"id":"gym80-3042","b":"Gym80","s":"Sygnum Dual","nr":"3042","n":"Schrägbank Dual","t":"S","u":"https://gym80.de/produkt/3042/","mg":["Brust","Obere Brust"],"m":"pushpull","p":{"back":25,"pa":35,"res":"stack","arc":{"R":1.0,"hint":[-1,0.6]}},"g":"Brust"},{"id":"gym80-3043","b":"Gym80","s":"Sygnum Dual","nr":"3043","n":"Schulterpresse Dual","t":"S","u":"https://gym80.de/produkt/3043/","mg":["Schulter"],"m":"pushpull","p":{"back":8,"pa":78,"res":"stack","arc":{"R":1.0,"hint":[-1,0]}},"g":"Schulter"},{"id":"gym80-3044","b":"Gym80","s":"Sygnum Dual","nr":"3044","n":"Rückenzugmaschine Dual","t":"S","u":"https://gym80.de/produkt/3044/","mg":["Latissimus","Rücken"],"m":"pushpull","p":{"back":10,"pa":75,"pull":1,"res":"stack","arc":{"R":1.0,"hint":[1,0]}},"g":"Rücken ziehen"},{"id":"gym80-3045","b":"Gym80","s":"Sygnum Dual","nr":"3045","n":"Rudermaschine Dual","t":"S","u":"https://gym80.de/produkt/3045/","mg":["Rücken"],"m":"pushpull","p":{"back":-12,"pa":0,"pull":1,"res":"stack","arc":{"R":1.0,"hint":[0,1]}},"g":"Rücken ziehen"},{"id":"gym80-3046","b":"Gym80","s":"Sygnum Dual","nr":"3046","n":"Beinpresse Dual","t":"S","u":"https://gym80.de/produkt/3046/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":10,"back":60,"u":8,"res":"stack"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4401","b":"Gym80","s":"Sygnum Dual","nr":"4401","n":"FTM Deadlift Maschine","t":"S","u":"https://gym80.de/produkt/4401/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4402","b":"Gym80","s":"Sygnum Dual","nr":"4402","n":"FTM Schulter und Brustpresse","t":"S","u":"https://gym80.de/produkt/4402/","mg":["Brust","Schulter"],"m":null,"p":null,"g":null},{"id":"gym80-4403","b":"Gym80","s":"Sygnum Dual","nr":"4403","n":"FTM Zug und Drückmaschine","t":"S","u":"https://gym80.de/produkt/4403/","mg":["Brust","Core","Rücken","Seitliche Bauchmuskulatur"],"m":null,"p":null,"g":null},{"id":"gym80-5004","b":"Gym80","s":"Sygnum Dual","nr":"5004","n":"Innovation Curler Maschine","t":"S","u":"https://gym80.de/produkt/5004/","mg":["Arme","Bizeps","Brachialis"],"m":"single","p":{"m":"biceps","res":"cam"},"g":"Arme"},{"id":"gym80-4004","b":"Gym80","s":"Sygnum Stations","nr":"4004","n":"Kabelzug Crossover","t":"S","u":"https://gym80.de/produkt/4004/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4012","b":"Gym80","s":"Sygnum Stations","nr":"4012","n":"Kabelzug Crossover Verstellbar","t":"S","u":"https://gym80.de/produkt/4012/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4016","b":"Gym80","s":"Sygnum Stations","nr":"4016","n":"Ruderstation","t":"S","u":"https://gym80.de/produkt/4016/","mg":["Rücken"],"m":"pushpull","p":{"back":0,"pa":0,"pull":1,"res":"stack"},"g":"Rücken ziehen"},{"id":"gym80-4032","b":"Gym80","s":"Sygnum Stations","nr":"4032","n":"4-STATIONENTURM","t":"S","u":"https://gym80.de/produkt/4032/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4033","b":"Gym80","s":"Sygnum Stations","nr":"4033","n":"Duplexstation","t":"S","u":"https://gym80.de/produkt/4033/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4034","b":"Gym80","s":"Sygnum Stations","nr":"4034","n":"Dual Verstellbarer Seilzug","t":"S","u":"https://gym80.de/produkt/4034/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4036","b":"Gym80","s":"Sygnum Stations","nr":"4036","n":"Multidrückstation","t":"S","u":"https://gym80.de/produkt/4036/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4042","b":"Gym80","s":"Sygnum Stations","nr":"4042","n":"Seilzug V-Station","t":"S","u":"https://gym80.de/produkt/4042/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4044","b":"Gym80","s":"Sygnum Stations","nr":"4044","n":"5-STATIONENTURM","t":"S","u":"https://gym80.de/produkt/4044/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4116","b":"Gym80","s":"Sygnum Stations","nr":"4116","n":"Rückenzugstation","t":"S","u":"https://gym80.de/produkt/4116/","mg":["Latissimus","Rücken"],"m":"pushpull","p":{"back":10,"pa":75,"pull":1,"res":"stack"},"g":"Rücken ziehen"},{"id":"gym80-4117","b":"Gym80","s":"Sygnum Stations","nr":"4117","n":"5-STATIONENTURM","t":"S","u":"https://gym80.de/produkt/4117/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4125","b":"Gym80","s":"Sygnum Stations","nr":"4125","n":"Seilzug Explosiv","t":"S","u":"https://gym80.de/produkt/4125/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4134","b":"Gym80","s":"Sygnum Stations","nr":"4134","n":"Seilzug Universal","t":"S","u":"https://gym80.de/produkt/4134/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4170","b":"Gym80","s":"Sygnum Stations","nr":"4170","n":"8-STATIONENTURM","t":"S","u":"https://gym80.de/produkt/4170/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4900","b":"Gym80","s":"Sygnum Stations","nr":"4900","n":"Incline Row Combo","t":"S","u":"https://gym80.de/produkt/4900/","mg":["Rücken"],"m":null,"p":null,"g":null},{"id":"gym80-5201","b":"Gym80","s":"Sygnum Stations","nr":"5201","n":"Multi-Power Station","t":"S","u":"https://gym80.de/produkt/5201/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-5242","b":"Gym80","s":"Sygnum Stations","nr":"5242","n":"Multi-Power Station Privategym","t":"S","u":"https://gym80.de/produkt/5242/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4018","b":"Gym80","s":"Pure Kraft","nr":"4018","n":"Rudermaschine T-Bar","t":"P","u":"https://gym80.de/produkt/4018/","mg":[],"m":null,"p":null,"g":null},{"id":"gym80-4023","b":"Gym80","s":"Pure Kraft","nr":"4023","n":"45 Grad Beinpresse","t":"P","u":"https://gym80.de/produkt/4023/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":45,"back":40,"u":8,"res":"grav","design":"g80-45"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4026","b":"Gym80","s":"Pure Kraft","nr":"4026","n":"Wadenmaschine Sitzend","t":"P","u":"https://gym80.de/produkt/4026/","mg":["Beine","Waden"],"m":"single","p":{"m":"calf_seat","res":"grav"},"g":"Waden"},{"id":"gym80-4038n","b":"Gym80","s":"Pure Kraft","nr":"4038N","n":"Kniebeugemaschine","t":"P","u":"https://gym80.de/produkt/4038n/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"hack","e":70,"u":6,"res":"grav"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4159n","b":"Gym80","s":"Pure Kraft","nr":"4159N","n":"Hackenschmidt","t":"P","u":"https://gym80.de/produkt/4159n/","mg":[],"m":"sled","p":{"kind":"hack","e":45,"u":10,"res":"grav"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4307","b":"Gym80","s":"Pure Kraft","nr":"4307","n":"Bauchmuskelbank Liegend","t":"P","u":"https://gym80.de/produkt/4307/","mg":["Core","Gerade Bauchmuskulatur"],"m":null,"p":null,"g":null},{"id":"gym80-4311","b":"Gym80","s":"Pure Kraft","nr":"4311","n":"Rückenzugmaschine Dual","t":"P","u":"https://gym80.de/produkt/4311/","mg":["Latissimus","Rücken"],"m":"pushpull","p":{"back":10,"pa":75,"pull":1,"res":"lever","arc":{"R":1.2,"hint":[1,0],"hornOff":20,"rp":1.0}},"g":"Rücken ziehen"},{"id":"gym80-4314","b":"Gym80","s":"Pure Kraft","nr":"4314","n":"Beinpresse Sitzend Dual","t":"P","u":"https://gym80.de/produkt/4314/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":12,"back":58,"u":8,"res":"grav","arc":{"R":1.15,"hint":[0,-1],"hornOff":-60,"rp":0.9}},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4317","b":"Gym80","s":"Pure Kraft","nr":"4317","n":"Bauchmuskelmaschine AB Swing","t":"P","u":"https://gym80.de/produkt/4317/","mg":["Bauch","Core"],"m":null,"p":null,"g":null},{"id":"gym80-4318","b":"Gym80","s":"Pure Kraft","nr":"4318","n":"Bodenhantel Multi-Grip","t":"P","u":"https://gym80.de/produkt/4318/","mg":["Rücken"],"m":null,"p":null,"g":null},{"id":"gym80-4319","b":"Gym80","s":"Pure Kraft","nr":"4319","n":"Low Row Dual","t":"P","u":"https://gym80.de/produkt/4319/","mg":["Rücken"],"m":"pushpull","p":{"back":0,"pa":-20,"pull":1,"res":"lever","arc":{"R":1.1,"hint":[0,-1],"hornOff":-20,"rp":0.8}},"g":"Rücken ziehen"},{"id":"gym80-4320","b":"Gym80","s":"Pure Kraft","nr":"4320","n":"Schultermaschine Dual","t":"P","u":"https://gym80.de/produkt/4320/","mg":["Schulter"],"m":"pushpull","p":{"back":8,"pa":78,"res":"lever","arc":{"R":1.1,"hint":[-1,0],"hornOff":-10,"rp":0.9}},"g":"Schulter"},{"id":"gym80-4321","b":"Gym80","s":"Pure Kraft","nr":"4321","n":"Gluteus Kick Maschine","t":"P","u":"https://gym80.de/produkt/4321/","mg":["Gluteus"],"m":"single","p":{"m":"glutekick","res":"lever","hornOff":-20},"g":"Gesäß & Hüfte"},{"id":"gym80-4322","b":"Gym80","s":"Pure Kraft","nr":"4322","n":"Rudermaschine Sitzend Dual","t":"P","u":"https://gym80.de/produkt/4322/","mg":["Rücken"],"m":"pushpull","p":{"back":-12,"pa":0,"pull":1,"res":"lever","arc":{"R":1.1,"hint":[0,1],"hornOff":-20,"rp":0.8}},"g":"Rücken ziehen"},{"id":"gym80-4324","b":"Gym80","s":"Pure Kraft","nr":"4324","n":"45 Grad Pivot Beinpresse","t":"P","u":"https://gym80.de/produkt/4324/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":45,"back":40,"u":8,"res":"grav","arc":{"R":1.4,"hint":[1,-1],"hornOff":-20,"rp":1.0}},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4325","b":"Gym80","s":"Pure Kraft","nr":"4325","n":"Seithebemaschine Dual","t":"P","u":"https://gym80.de/produkt/4325/","mg":["Schulter"],"m":"single","p":{"m":"latraise","res":"lever","hornOff":0},"g":"Schulter"},{"id":"gym80-4326","b":"Gym80","s":"Pure Kraft","nr":"4326","n":"Brustmaschine Dual","t":"P","u":"https://gym80.de/produkt/4326/","mg":["Brust"],"m":null,"p":null,"g":null},{"id":"gym80-4327","b":"Gym80","s":"Pure Kraft","nr":"4327","n":"Power Row Dual","t":"P","u":"https://gym80.de/produkt/4327/","mg":["Rücken"],"m":"pushpull","p":{"back":-12,"pa":-10,"pull":1,"res":"lever","arc":{"R":1.1,"hint":[0,-1],"hornOff":-20,"rp":0.8}},"g":"Rücken ziehen"},{"id":"gym80-4328","b":"Gym80","s":"Pure Kraft","nr":"4328","n":"Bankdrückmaschine Sitzend Dual","t":"P","u":"https://gym80.de/produkt/4328/","mg":["Brust"],"m":"pushpull","p":{"back":15,"pa":0,"res":"lever","arc":{"R":1.1,"hint":[-0.3,1],"hornOff":-10,"rp":0.9}},"g":"Brust"},{"id":"gym80-4329n","b":"Gym80","s":"Pure Kraft","nr":"4329N","n":"Schrägbank Dual","t":"P","u":"https://gym80.de/produkt/4329n/","mg":["Brust","Obere Brust"],"m":"pushpull","p":{"back":25,"pa":35,"res":"lever","arc":{"R":1.1,"hint":[-1,0.6],"hornOff":-15,"rp":0.9}},"g":"Brust"},{"id":"gym80-4331","b":"Gym80","s":"Pure Kraft","nr":"4331","n":"Drückbank Liegend Dual","t":"P","u":"https://gym80.de/produkt/4331/","mg":["Brust"],"m":"pushpull","p":{"back":88,"pa":0,"res":"lever","arc":{"R":1.1,"hint":[-1,0.2],"hornOff":-10,"rp":0.9}},"g":"Brust"},{"id":"gym80-4332","b":"Gym80","s":"Pure Kraft","nr":"4332","n":"Deadlift Drehgriffe Dual","t":"P","u":"https://gym80.de/produkt/4332/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4333","b":"Gym80","s":"Pure Kraft","nr":"4333","n":"Deadlift Doppelgriffe Dual","t":"P","u":"https://gym80.de/produkt/4333/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4335","b":"Gym80","s":"Pure Kraft","nr":"4335","n":"Trizeps Dip Maschine Dual","t":"P","u":"https://gym80.de/produkt/4335/","mg":["Arme","Brust","Trizeps"],"m":null,"p":null,"g":null},{"id":"gym80-4336n","b":"Gym80","s":"Pure Kraft","nr":"4336N","n":"Beinstrecker","t":"P","u":"https://gym80.de/produkt/4336n/","mg":["Beine"],"m":"single","p":{"m":"legext","res":"lever","hornOff":-35},"g":"Beinstrecker & -beuger"},{"id":"gym80-4337n","b":"Gym80","s":"Pure Kraft","nr":"4337N","n":"Beinbeuger","t":"P","u":"https://gym80.de/produkt/4337n/","mg":["Beinbeuger","Beine"],"m":"single","p":{"m":"legcurl_seated","res":"lever","hornOff":40},"g":"Beinstrecker & -beuger"},{"id":"gym80-4338n","b":"Gym80","s":"Pure Kraft","nr":"4338N","n":"Bizepsmaschine","t":"P","u":"https://gym80.de/produkt/4338n/","mg":["Arme","Bizeps"],"m":"single","p":{"m":"biceps","res":"lever","hornOff":-30},"g":"Arme"},{"id":"gym80-4339n","b":"Gym80","s":"Pure Kraft","nr":"4339N","n":"Trizepsmaschine","t":"P","u":"https://gym80.de/produkt/4339n/","mg":["Arme","Trizeps"],"m":"single","p":{"m":"triceps","res":"lever","hornOff":30},"g":"Arme"},{"id":"gym80-4340","b":"Gym80","s":"Pure Kraft","nr":"4340","n":"High Row Dual","t":"P","u":"https://gym80.de/produkt/4340/","mg":["Rücken"],"m":"pushpull","p":{"back":0,"pa":45,"pull":1,"res":"lever","arc":{"R":1.2,"hint":[1,-0.5],"hornOff":20,"rp":1.0}},"g":"Rücken ziehen"},{"id":"gym80-4341","b":"Gym80","s":"Pure Kraft","nr":"4341","n":"Butterfly Dual","t":"P","u":"https://gym80.de/produkt/4341/","mg":["Brust"],"m":"single","p":{"m":"fly","res":"lever","hornOff":0},"g":"Brust"},{"id":"gym80-4342n","b":"Gym80","s":"Pure Kraft","nr":"4342N","n":"Bauchmuskelmaschine Klappsitz","t":"P","u":"https://gym80.de/produkt/4342n/","mg":["Bauch","Core"],"m":null,"p":null,"g":null},{"id":"gym80-4343","b":"Gym80","s":"Pure Kraft","nr":"4343","n":"Bauchmuskelmaschine Crunch","t":"P","u":"https://gym80.de/produkt/4343/","mg":["Core","Gerade Bauchmuskulatur"],"m":"single","p":{"m":"crunch","res":"lever","hornOff":20},"g":"Rumpf"},{"id":"gym80-4344","b":"Gym80","s":"Pure Kraft","nr":"4344","n":"Butterfly Reverse Dual","t":"P","u":"https://gym80.de/produkt/4344/","mg":["Hintere Schulter","Schulter"],"m":"single","p":{"m":"revfly","res":"lever","hornOff":0},"g":"Schulter"},{"id":"gym80-4345","b":"Gym80","s":"Pure Kraft","nr":"4345","n":"55 Grad Wadenmaschine Stehend","t":"P","u":"https://gym80.de/produkt/4345/","mg":["Beine","Waden"],"m":"single","p":{"m":"calf_stand","res":"grav"},"g":"Waden"},{"id":"gym80-4346","b":"Gym80","s":"Pure Kraft","nr":"4346","n":"Negativdrückbank Dual","t":"P","u":"https://gym80.de/produkt/4346/","mg":["Brust","Untere Brust"],"m":"pushpull","p":{"back":15,"pa":-25,"res":"lever","arc":{"R":1.1,"hint":[0,1],"hornOff":-10,"rp":0.9}},"g":"Brust"},{"id":"gym80-4348","b":"Gym80","s":"Pure Kraft","nr":"4348","n":"Tibialismaschine Sitzend","t":"P","u":"https://gym80.de/produkt/4348/","mg":["Beine","Tibialis"],"m":null,"p":null,"g":null},{"id":"gym80-4350n","b":"Gym80","s":"Pure Kraft","nr":"4350N","n":"Überzugmaschine","t":"P","u":"https://gym80.de/produkt/4350n/","mg":["Brust","Latissimus","Rücken"],"m":"single","p":{"m":"pullover","res":"lever","hornOff":0},"g":"Rücken ziehen"},{"id":"gym80-4352","b":"Gym80","s":"Pure Kraft","nr":"4352","n":"Booty Booster","t":"P","u":"https://gym80.de/produkt/4352/","mg":["Gluteus"],"m":"hipthrust","p":{"machine":1},"g":"Gesäß & Hüfte"},{"id":"gym80-4353n","b":"Gym80","s":"Pure Kraft","nr":"4353N","n":"Pendulum Squat","t":"P","u":"https://gym80.de/produkt/4353n/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"hack","e":84,"u":20,"res":"grav","design":"g80-pend","arc":{"pivotRel":[1.7,0.3],"torsoRot":1,"hornMode":"arm","hornAng":0,"rp":1.75}},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4354","b":"Gym80","s":"Pure Kraft","nr":"4354","n":"Vertikale Beinpresse","t":"P","u":"https://gym80.de/produkt/4354/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":88,"back":4,"u":6,"res":"grav"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4355","b":"Gym80","s":"Pure Kraft","nr":"4355","n":"Bizepsmaschine Dual","t":"P","u":"https://gym80.de/produkt/4355/","mg":["Arme","Bizeps"],"m":"single","p":{"m":"biceps","res":"lever","hornOff":-30},"g":"Arme"},{"id":"gym80-4360","b":"Gym80","s":"Pure Kraft","nr":"4360","n":"Belt Squat","t":"P","u":"https://gym80.de/produkt/4360/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"belt","e":90,"u":6,"res":"grav"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4366","b":"Gym80","s":"Pure Kraft","nr":"4366","n":"Bizeps Überkopf","t":"P","u":"https://gym80.de/produkt/4366/","mg":["Arme","Bizeps"],"m":"single","p":{"m":"biceps_over","res":"lever","hornOff":-20},"g":"Arme"},{"id":"gym80-4371","b":"Gym80","s":"Pure Kraft","nr":"4371","n":"Nackendrückmaschine","t":"P","u":"https://gym80.de/produkt/4371/","mg":["Schulter"],"m":"pushpull","p":{"back":0,"pa":92,"res":"lever","arc":{"R":1.1,"hint":[-1,0],"hornOff":-10,"rp":0.9}},"g":"Schulter"},{"id":"gym80-4372","b":"Gym80","s":"Pure Kraft","nr":"4372","n":"Multigelenk Stehend","t":"P","u":"https://gym80.de/produkt/4372/","mg":["Ganzkörper"],"m":null,"p":null,"g":null},{"id":"gym80-4373","b":"Gym80","s":"Pure Kraft","nr":"4373","n":"Beinbeuger Stehend","t":"P","u":"https://gym80.de/produkt/4373/","mg":["Beinbeuger","Beine"],"m":"single","p":{"m":"legcurl_standing","res":"lever","hornOff":30},"g":"Beinstrecker & -beuger"},{"id":"gym80-4374","b":"Gym80","s":"Pure Kraft","nr":"4374","n":"Stehende Abduktion","t":"P","u":"https://gym80.de/produkt/4374/","mg":["Abduktoren","Gluteus"],"m":"single","p":{"m":"abd","res":"lever","hornOff":0},"g":"Gesäß & Hüfte"},{"id":"gym80-4375","b":"Gym80","s":"Pure Kraft","nr":"4375","n":"Inverse Leg Curl","t":"P","u":"https://gym80.de/produkt/4375/","mg":["Beinbeuger","Beine"],"m":null,"p":null,"g":null},{"id":"gym80-4376","b":"Gym80","s":"Pure Kraft","nr":"4376","n":"Inner Chest Liegend Dual","t":"P","u":"https://gym80.de/produkt/4376/","mg":["Brust"],"m":"pushpull","p":{"back":88,"pa":0,"res":"lever","arc":{"R":1.0,"hint":[-1,0.2],"hornOff":-10,"rp":0.9}},"g":"Brust"},{"id":"gym80-4379","b":"Gym80","s":"Pure Kraft","nr":"4379","n":"Trizeps Überkopf","t":"P","u":"https://gym80.de/produkt/4379/","mg":["Arme","Trizeps"],"m":"single","p":{"m":"triceps_over","res":"lever","hornOff":20},"g":"Arme"},{"id":"gym80-4380","b":"Gym80","s":"Pure Kraft","nr":"4380","n":"Donkey Calf","t":"P","u":"https://gym80.de/produkt/4380/","mg":["Beine","Waden"],"m":"single","p":{"m":"calf_stand","res":"grav","donkey":1},"g":"Waden"},{"id":"gym80-4382","b":"Gym80","s":"Pure Kraft","nr":"4382","n":"High Row mit Beweglichen Griffen","t":"P","u":"https://gym80.de/produkt/4382/","mg":["Rücken"],"m":"pushpull","p":{"back":0,"pa":45,"pull":1,"res":"lever","arc":{"R":1.2,"hint":[1,-0.5],"hornOff":20,"rp":1.0}},"g":"Rücken ziehen"},{"id":"gym80-4383","b":"Gym80","s":"Pure Kraft","nr":"4383","n":"55 Grad Rudermaschine","t":"P","u":"https://gym80.de/produkt/4383/","mg":["Rücken"],"m":"pushpull","p":{"back":-35,"pa":0,"pull":1,"res":"lever","arc":{"R":1.1,"hint":[0,-1],"hornOff":-20,"rp":0.8}},"g":"Rücken ziehen"},{"id":"gym80-4384","b":"Gym80","s":"Pure Kraft","nr":"4384","n":"Abduktion 3D","t":"P","u":"https://gym80.de/produkt/4384/","mg":["Abduktoren","Gluteus"],"m":"single","p":{"m":"abd","res":"lever","hornOff":0},"g":"Gesäß & Hüfte"},{"id":"gym80-4385","b":"Gym80","s":"Pure Kraft","nr":"4385","n":"Seithebemaschine Stehend","t":"P","u":"https://gym80.de/produkt/4385/","mg":["Schulter"],"m":"single","p":{"m":"latraise","res":"lever","hornOff":0},"g":"Schulter"},{"id":"gym80-4386n","b":"Gym80","s":"Pure Kraft","nr":"4386N","n":"Booty Booster Special","t":"P","u":"https://gym80.de/produkt/4386n/","mg":["Beine","Gluteus"],"m":"hipthrust","p":{"machine":1},"g":"Gesäß & Hüfte"},{"id":"gym80-4388","b":"Gym80","s":"Pure Kraft","nr":"4388","n":"Viking Press","t":"P","u":"https://gym80.de/produkt/4388/","mg":["Schulter"],"m":"pushpull","p":{"back":0,"pa":85,"res":"lever","arc":{"R":1.2,"hint":[1,0],"hornOff":10,"rp":1.0}},"g":"Schulter"},{"id":"gym80-4389","b":"Gym80","s":"Pure Kraft","nr":"4389","n":"Leverage Squat","t":"P","u":"https://gym80.de/produkt/4389/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"hack","e":75,"u":6,"res":"grav","arc":{"R":1.3,"hint":[1,-0.2],"hornOff":-10,"rp":1.1}},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4390","b":"Gym80","s":"Pure Kraft","nr":"4390","n":"Butterfly 50 Grad","t":"P","u":"https://gym80.de/produkt/4390/","mg":["Brust"],"m":"single","p":{"m":"fly","res":"lever","hornOff":0},"g":"Brust"},{"id":"gym80-4391","b":"Gym80","s":"Pure Kraft","nr":"4391","n":"3D Leg Machine","t":"P","u":"https://gym80.de/produkt/4391/","mg":["Beine","Gluteus","Rücken"],"m":null,"p":null,"g":null},{"id":"gym80-4392","b":"Gym80","s":"Pure Kraft","nr":"4392","n":"Beinstrecker Stehend","t":"P","u":"https://gym80.de/produkt/4392/","mg":["Beine"],"m":"single","p":{"m":"legext","res":"lever","hornOff":-35,"standing":1},"g":"Beinstrecker & -beuger"},{"id":"gym80-4361","b":"Gym80","s":"Pure Kraft Strong","nr":"4361","n":"Beinpresse Dual","t":"P","u":"https://gym80.de/produkt/4361/","mg":["Beine","Gluteus"],"m":"sled","p":{"kind":"legpress","a":45,"back":40,"u":8,"res":"grav","design":"g80-45"},"g":"Beinpresse & Kniebeuge"},{"id":"gym80-4362","b":"Gym80","s":"Pure Kraft Strong","nr":"4362","n":"Negativdrückbank Dual","t":"P","u":"https://gym80.de/produkt/4362/","mg":["Brust","Untere Brust"],"m":"pushpull","p":{"back":15,"pa":-25,"res":"lever","arc":{"R":1.1,"hint":[0,1],"hornOff":-10,"rp":0.9}},"g":"Brust"},{"id":"gym80-4363","b":"Gym80","s":"Pure Kraft Strong","nr":"4363","n":"Schulterdrückmaschine Dual","t":"P","u":"https://gym80.de/produkt/4363/","mg":["Schulter"],"m":"pushpull","p":{"back":8,"pa":78,"res":"lever","arc":{"R":1.1,"hint":[-1,0],"hornOff":-10,"rp":0.9}},"g":"Schulter"},{"id":"gym80-4364","b":"Gym80","s":"Pure Kraft Strong","nr":"4364","n":"Drückbank Dual","t":"P","u":"https://gym80.de/produkt/4364/","mg":["Brust"],"m":"pushpull","p":{"back":88,"pa":0,"res":"lever","arc":{"R":1.1,"hint":[-1,0.2],"hornOff":-10,"rp":0.9}},"g":"Brust"},{"id":"gym80-4365","b":"Gym80","s":"Pure Kraft Strong","nr":"4365","n":"Schrägbank Dual","t":"P","u":"https://gym80.de/produkt/4365/","mg":["Brust","Obere Brust"],"m":"pushpull","p":{"back":25,"pa":35,"res":"lever","arc":{"R":1.1,"hint":[-1,0.6],"hornOff":-15,"rp":0.9}},"g":"Brust"},{"id":"prime-evolution-abdominal-crunch","b":"Prime","s":"Evolution","nr":"","n":"Abdominal Crunch","t":"S","u":"","mg":[],"m":"single","p":{"m":"crunch","res":"prime"},"g":"Rumpf"},{"id":"prime-evolution-arm-curl","b":"Prime","s":"Evolution","nr":"","n":"Arm Curl","t":"S","u":"","mg":[],"m":"single","p":{"m":"biceps","res":"prime"},"g":"Arme"},{"id":"prime-evolution-chest-press","b":"Prime","s":"Evolution","nr":"","n":"Chest Press","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":15,"pa":0,"res":"prime"},"g":"Brust"},{"id":"prime-evolution-lat-pulldown","b":"Prime","s":"Evolution","nr":"","n":"Lat Pulldown","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":10,"pa":75,"pull":1,"res":"prime"},"g":"Rücken ziehen"},{"id":"prime-evolution-leg-extension","b":"Prime","s":"Evolution","nr":"","n":"Leg Extension","t":"S","u":"","mg":[],"m":"single","p":{"m":"legext","res":"prime"},"g":"Beinstrecker & -beuger"},{"id":"prime-evolution-leg-press","b":"Prime","s":"Evolution","nr":"","n":"Leg Press","t":"S","u":"","mg":[],"m":"sled","p":{"kind":"legpress","a":10,"back":60,"u":8,"res":"stack"},"g":"Beinpresse & Kniebeuge"},{"id":"prime-evolution-low-back-extension","b":"Prime","s":"Evolution","nr":"","n":"Low Back Extension","t":"S","u":"","mg":[],"m":"single","p":{"m":"backext","res":"prime"},"g":"Rumpf"},{"id":"prime-evolution-prone-leg-curl","b":"Prime","s":"Evolution","nr":"","n":"Prone Leg Curl","t":"S","u":"","mg":[],"m":"single","p":{"m":"legcurl_prone","res":"prime"},"g":"Beinstrecker & -beuger"},{"id":"prime-evolution-seated-leg-curl","b":"Prime","s":"Evolution","nr":"","n":"Seated Leg Curl","t":"S","u":"","mg":[],"m":"single","p":{"m":"legcurl_seated","res":"prime"},"g":"Beinstrecker & -beuger"},{"id":"prime-evolution-seated-row","b":"Prime","s":"Evolution","nr":"","n":"Seated Row","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":-12,"pa":0,"pull":1,"res":"prime"},"g":"Rücken ziehen"},{"id":"prime-evolution-shoulder-press","b":"Prime","s":"Evolution","nr":"","n":"Shoulder Press","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":8,"pa":78,"res":"prime"},"g":"Schulter"},{"id":"prime-evolution-tricep-extension","b":"Prime","s":"Evolution","nr":"","n":"Tricep Extension","t":"S","u":"","mg":[],"m":"single","p":{"m":"triceps","res":"prime"},"g":"Arme"},{"id":"prime-hybrid-abdominal-crunch","b":"Prime","s":"Hybrid","nr":"","n":"Abdominal Crunch","t":"S","u":"","mg":[],"m":"single","p":{"m":"crunch","res":"prime"},"g":"Rumpf"},{"id":"prime-hybrid-arm-curl","b":"Prime","s":"Hybrid","nr":"","n":"Arm Curl","t":"S","u":"","mg":[],"m":"single","p":{"m":"biceps","res":"prime"},"g":"Arme"},{"id":"prime-hybrid-chest-press","b":"Prime","s":"Hybrid","nr":"","n":"Chest Press","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":15,"pa":0,"res":"prime"},"g":"Brust"},{"id":"prime-hybrid-incline-press","b":"Prime","s":"Hybrid","nr":"","n":"Incline Press","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":25,"pa":35,"res":"prime"},"g":"Brust"},{"id":"prime-hybrid-inner-thigh","b":"Prime","s":"Hybrid","nr":"","n":"Inner Thigh","t":"S","u":"","mg":[],"m":"single","p":{"m":"add","res":"prime"},"g":"Gesäß & Hüfte"},{"id":"prime-hybrid-inner-outer-thigh","b":"Prime","s":"Hybrid","nr":"","n":"Inner/Outer Thigh","t":"S","u":"","mg":[],"m":"single","p":{"m":"abd","res":"prime"},"g":"Gesäß & Hüfte"},{"id":"prime-hybrid-lat-pulldown","b":"Prime","s":"Hybrid","nr":"","n":"Lat Pulldown","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":10,"pa":75,"pull":1,"res":"prime"},"g":"Rücken ziehen"},{"id":"prime-hybrid-lateral-raise","b":"Prime","s":"Hybrid","nr":"","n":"Lateral Raise","t":"S","u":"","mg":[],"m":"single","p":{"m":"latraise","res":"prime"},"g":"Schulter"},{"id":"prime-hybrid-leg-extension","b":"Prime","s":"Hybrid","nr":"","n":"Leg Extension","t":"S","u":"","mg":[],"m":"single","p":{"m":"legext","res":"prime"},"g":"Beinstrecker & -beuger"},{"id":"prime-hybrid-leg-extension-leg-curl-combo","b":"Prime","s":"Hybrid","nr":"","n":"Leg Extension/Leg Curl Combo","t":"S","u":"","mg":[],"m":"single","p":{"m":"legext","res":"prime"},"g":"Beinstrecker & -beuger"},{"id":"prime-hybrid-leg-press","b":"Prime","s":"Hybrid","nr":"","n":"Leg Press","t":"S","u":"","mg":[],"m":"sled","p":{"kind":"legpress","a":10,"back":60,"u":8,"res":"stack"},"g":"Beinpresse & Kniebeuge"},{"id":"prime-hybrid-low-back-extension","b":"Prime","s":"Hybrid","nr":"","n":"Low Back Extension","t":"S","u":"","mg":[],"m":"single","p":{"m":"backext","res":"prime"},"g":"Rumpf"},{"id":"prime-hybrid-multi-hip","b":"Prime","s":"Hybrid","nr":"","n":"Multi-Hip","t":"S","u":"","mg":[],"m":"single","p":{"m":"glutekick","res":"prime"},"g":"Gesäß & Hüfte"},{"id":"prime-hybrid-outer-thigh","b":"Prime","s":"Hybrid","nr":"","n":"Outer Thigh","t":"S","u":"","mg":[],"m":"single","p":{"m":"abd","res":"prime"},"g":"Gesäß & Hüfte"},{"id":"prime-hybrid-pec-fly","b":"Prime","s":"Hybrid","nr":"","n":"Pec Fly","t":"S","u":"","mg":[],"m":"single","p":{"m":"fly","res":"prime"},"g":"Brust"},{"id":"prime-hybrid-pec-rear-delt","b":"Prime","s":"Hybrid","nr":"","n":"Pec/Rear Delt","t":"S","u":"","mg":[],"m":"single","p":{"m":"revfly","res":"prime"},"g":"Schulter"},{"id":"prime-hybrid-prone-leg-curl","b":"Prime","s":"Hybrid","nr":"","n":"Prone Leg Curl","t":"S","u":"","mg":[],"m":"single","p":{"m":"legcurl_prone","res":"prime"},"g":"Beinstrecker & -beuger"},{"id":"prime-hybrid-pullover","b":"Prime","s":"Hybrid","nr":"","n":"Pullover","t":"S","u":"","mg":[],"m":"single","p":{"m":"pullover","res":"prime"},"g":"Rücken ziehen"},{"id":"prime-hybrid-rotary-torso","b":"Prime","s":"Hybrid","nr":"","n":"Rotary Torso","t":"S","u":"","mg":[],"m":null,"p":null,"g":null},{"id":"prime-hybrid-seated-calf-press","b":"Prime","s":"Hybrid","nr":"","n":"Seated Calf Press","t":"S","u":"","mg":[],"m":"single","p":{"m":"calf_seat","res":"prime"},"g":"Waden"},{"id":"prime-hybrid-seated-leg-curl","b":"Prime","s":"Hybrid","nr":"","n":"Seated Leg Curl","t":"S","u":"","mg":[],"m":"single","p":{"m":"legcurl_seated","res":"prime"},"g":"Beinstrecker & -beuger"},{"id":"prime-hybrid-seated-pushdown","b":"Prime","s":"Hybrid","nr":"","n":"Seated Pushdown","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":0,"pa":-80,"res":"prime"},"g":"Arme"},{"id":"prime-hybrid-seated-row","b":"Prime","s":"Hybrid","nr":"","n":"Seated Row","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":-12,"pa":0,"pull":1,"res":"prime"},"g":"Rücken ziehen"},{"id":"prime-hybrid-shoulder-press","b":"Prime","s":"Hybrid","nr":"","n":"Shoulder Press","t":"S","u":"","mg":[],"m":"pushpull","p":{"back":8,"pa":78,"res":"prime"},"g":"Schulter"},{"id":"prime-hybrid-tricep-extension","b":"Prime","s":"Hybrid","nr":"","n":"Tricep Extension","t":"S","u":"","mg":[],"m":"single","p":{"m":"triceps","res":"prime"},"g":"Arme"},{"id":"prime-plate-loaded-abdominal-crunch","b":"Prime","s":"Plate Loaded","nr":"","n":"Abdominal Crunch","t":"P","u":"","mg":[],"m":"single","p":{"m":"crunch","res":"lever","hornOff":20,"prime":1},"g":"Rumpf"},{"id":"prime-plate-loaded-arm-curl","b":"Prime","s":"Plate Loaded","nr":"","n":"Arm Curl","t":"P","u":"","mg":[],"m":"single","p":{"m":"biceps","res":"lever","hornOff":-30,"prime":1},"g":"Arme"},{"id":"prime-plate-loaded-chest-press","b":"Prime","s":"Plate Loaded","nr":"","n":"Chest Press","t":"P","u":"","mg":[],"m":"pushpull","p":{"back":15,"pa":0,"res":"lever","prime":1,"arc":{"R":1.1,"hint":[-0.3,1],"hornOff":-10,"rp":0.9}},"g":"Brust"},{"id":"prime-plate-loaded-extreme-row","b":"Prime","s":"Plate Loaded","nr":"","n":"Extreme Row","t":"P","u":"","mg":[],"m":"xrow","p":{"prime":1,"res":"lever"},"g":"Rücken ziehen"},{"id":"prime-plate-loaded-hack-squat","b":"Prime","s":"Plate Loaded","nr":"","n":"Hack Squat","t":"P","u":"","mg":[],"m":"sled","p":{"kind":"hack","e":45,"u":10,"res":"grav"},"g":"Beinpresse & Kniebeuge"},{"id":"prime-plate-loaded-incline-press","b":"Prime","s":"Plate Loaded","nr":"","n":"Incline Press","t":"P","u":"","mg":[],"m":"pushpull","p":{"back":25,"pa":35,"res":"lever","prime":1,"arc":{"R":1.1,"hint":[-1,0.6],"hornOff":-15,"rp":0.9}},"g":"Brust"},{"id":"prime-plate-loaded-lat-pulldown","b":"Prime","s":"Plate Loaded","nr":"","n":"Lat Pulldown","t":"P","u":"","mg":[],"m":"pushpull","p":{"back":10,"pa":75,"pull":1,"res":"lever","prime":1,"arc":{"R":1.2,"hint":[1,0],"hornOff":20,"rp":1.0}},"g":"Rücken ziehen"},{"id":"prime-plate-loaded-leg-extension","b":"Prime","s":"Plate Loaded","nr":"","n":"Leg Extension","t":"P","u":"","mg":[],"m":"single","p":{"m":"legext","res":"lever","hornOff":-35,"prime":1},"g":"Beinstrecker & -beuger"},{"id":"prime-plate-loaded-leg-extension-leg-curl-combo","b":"Prime","s":"Plate Loaded","nr":"","n":"Leg Extension/Leg Curl Combo","t":"P","u":"","mg":[],"m":"single","p":{"m":"legext","res":"lever","hornOff":-35,"prime":1},"g":"Beinstrecker & -beuger"},{"id":"prime-plate-loaded-leg-press","b":"Prime","s":"Plate Loaded","nr":"","n":"Leg Press","t":"P","u":"","mg":[],"m":"sled","p":{"kind":"legpress","a":12,"back":58,"u":8,"res":"grav","design":"prime-lp","prime":1,"arc":{"R":1.25,"hint":[0.3,1],"hornOff":-60,"rp":0.9}},"g":"Beinpresse & Kniebeuge"},{"id":"prime-plate-loaded-low-back-extension","b":"Prime","s":"Plate Loaded","nr":"","n":"Low Back Extension","t":"P","u":"","mg":[],"m":"single","p":{"m":"backext","res":"lever","hornOff":0,"prime":1},"g":"Rumpf"},{"id":"prime-plate-loaded-pendulum-squat","b":"Prime","s":"Plate Loaded","nr":"","n":"Pendulum Squat","t":"P","u":"","mg":[],"m":"sled","p":{"kind":"hack","e":84,"u":20,"res":"grav","design":"prime-pend","arc":{"pivotRel":[1.7,0.3],"torsoRot":1,"hornMode":"arm","hornAng":8,"rp":1.5}},"g":"Beinpresse & Kniebeuge"},{"id":"prime-plate-loaded-prone-leg-curl","b":"Prime","s":"Plate Loaded","nr":"","n":"Prone Leg Curl","t":"P","u":"","mg":[],"m":"single","p":{"m":"legcurl_prone","res":"lever","hornOff":40,"prime":1},"g":"Beinstrecker & -beuger"},{"id":"prime-plate-loaded-pulldown","b":"Prime","s":"Plate Loaded","nr":"","n":"Pulldown","t":"P","u":"","mg":[],"m":"pushpull","p":{"back":10,"pa":88,"pull":1,"res":"lever","prime":1,"arc":{"R":1.2,"hint":[1,0],"hornOff":20,"rp":1.0}},"g":"Rücken ziehen"},{"id":"prime-plate-loaded-seated-row","b":"Prime","s":"Plate Loaded","nr":"","n":"Seated Row","t":"P","u":"","mg":[],"m":"pushpull","p":{"back":-12,"pa":0,"pull":1,"res":"lever","prime":1,"arc":{"R":1.1,"hint":[0,1],"hornOff":-20,"rp":0.8}},"g":"Rücken ziehen"},{"id":"prime-plate-loaded-shoulder-press","b":"Prime","s":"Plate Loaded","nr":"","n":"Shoulder Press","t":"P","u":"","mg":[],"m":"pushpull","p":{"back":8,"pa":78,"res":"lever","prime":1,"arc":{"R":1.1,"hint":[-1,0],"hornOff":-10,"rp":0.9}},"g":"Schulter"},{"id":"prime-plate-loaded-tricep-extension","b":"Prime","s":"Plate Loaded","nr":"","n":"Tricep Extension","t":"P","u":"","mg":[],"m":"single","p":{"m":"triceps","res":"lever","hornOff":30,"prime":1},"g":"Arme"}];
// ===== Hebel-Labor Engine v2 =====
const G=9.81, D2R=Math.PI/180, R2D=180/Math.PI;
const V=(x,y)=>({x,y});
const add=(a,b)=>V(a.x+b.x,a.y+b.y), sub=(a,b)=>V(a.x-b.x,a.y-b.y), mul=(a,s)=>V(a.x*s,a.y*s);
const len=a=>Math.hypot(a.x,a.y), unit=a=>{const l=len(a)||1;return V(a.x/l,a.y/l)};
const dot=(a,b)=>a.x*b.x+a.y*b.y, cross=(a,b)=>a.x*b.y-a.y*b.x;
const ccw=a=>V(-a.y,a.x), cw=a=>V(a.y,-a.x);
const dir=d=>V(Math.cos(d*D2R),Math.sin(d*D2R));
const angOf=v=>Math.atan2(v.y,v.x)*R2D;
const rot=(a,t)=>V(a.x*Math.cos(t)-a.y*Math.sin(t),a.x*Math.sin(t)+a.y*Math.cos(t));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const angAt=(J,P,Q)=>{const u=unit(sub(P,J)),w=unit(sub(Q,J));return Math.acos(clamp(dot(u,w),-1,1))*R2D;};
const hipSigned=(H,Sh,K)=>{const u=unit(sub(K,H)),w=unit(sub(Sh,H));let a=Math.atan2(cross(u,w),dot(u,w))*R2D;if(a<0)a+=360;return a;};
const wrap=a=>{while(a>180)a-=360;while(a<-180)a+=360;return a;};
function ik(A,B,l1,l2){
  const dv=sub(B,A); const d=clamp(len(dv),Math.abs(l1-l2)+1e-3,l1+l2-1e-4);
  const u=unit(dv), a=(l1*l1-l2*l2+d*d)/(2*d), h=Math.sqrt(Math.max(0,l1*l1-a*a));
  const m=add(A,mul(u,a)); return{ccw:add(m,mul(ccw(u),h)),cw:add(m,mul(ccw(u),-h))};
}
function body(h,m){return{Lth:.245*h,Ls:.246*h,Lt:.288*h,Lu:.186*h,Lf:.146*h,head:.062*h,foot:.152*h,h,m}}

// ---------- muscles ----------
const MUS={
  glute:{name:'Gesäß',latin:'Gluteus maximus · Hüftstrecker',c:'#ff4fa3'},
  quad:{name:'Quadrizeps',latin:'Kniestrecker',c:'#38e3a1'},
  ham:{name:'Beinbeuger',latin:'Hamstrings · Kniebeuger',c:'#ffb547'},
  hipflex:{name:'Hüftbeuger',latin:'Iliopsoas, Rectus femoris',c:'#8fa2ff'},
  biceps:{name:'Bizeps',latin:'Ellbogenbeuger',c:'#b58cff'},
  triceps:{name:'Trizeps',latin:'Ellbogenstrecker',c:'#6fd6ff'},
  frontdelt:{name:'Brust & vordere Schulter',latin:'Pectoralis, Deltoideus anterior',c:'#f6c453'},
  lat:{name:'Latissimus',latin:'Schulterstrecker, Teres major',c:'#2ec4b6'},
  deltlat:{name:'Seitliche Schulter',latin:'Deltoideus pars acromialis',c:'#f6c453'},
  pec:{name:'Brust',latin:'Pectoralis major',c:'#f6c453'},
  reardelt:{name:'Hintere Schulter',latin:'Deltoideus posterior, Rhomboiden',c:'#ff9ecb'},
  uback:{name:'Oberer Rücken',latin:'Trapezius (Mitte/unten), Rhomboiden, hintere Schulter',c:'#e6c84f'},
  calf:{name:'Wade',latin:'Gastrocnemius, Soleus',c:'#ff7a90'},
  tibialis:{name:'Schienbeinmuskel',latin:'Tibialis anterior',c:'#9fb3ff'},
  erector:{name:'Rückenstrecker',latin:'Erector spinae + Gesäß',c:'#c8f169'},
  abs:{name:'Bauch',latin:'Rectus abdominis',c:'#ffa94d'},
  abd:{name:'Abduktoren',latin:'Gluteus medius/minimus',c:'#ff6fd8'},
  add:{name:'Adduktoren',latin:'Adductor magnus/longus',c:'#a3e635'}
};
const JNAME={shUB:'Schulterblatt / hintere Schulter',hip:'Hüfte',knee:'Knie',elbow:'Ellbogen',shoulder:'Schulter',trunk:'Rumpf',ankle:'Sprunggelenk',shAbd:'Schulter (Abduktion)',shHz:'Schulter (horizontal)',hipAbd:'Hüfte (Abduktion)'};

// ---------- strength capacity ----------
// Anderson, Madigan & Nussbaum 2007 (J Biomech 40:3105): T = C1·BW·H·cos(C2(θ−C3)), males 18–25, isometric
const ANDERSON={quad:[.163,1.258,1.133],ham:[.087,.869,.522],glute:[.161,.958,.932],hipflex:[.113,.738,.214],calf:[.095,1.391,.408]};
function capacity(mu,s,B){
  const A=s.ang||{}; const BWH=B.m*G*B.h;
  if(ANDERSON[mu]){const [c1,c2,c3]=ANDERSON[mu];
    const th=(mu==='quad'||mu==='ham')?A.kneeFlex:(mu==='calf'?A.dorsi:A.hipFlex);
    if(th==null) return null;
    let T=c1*BWH*Math.max(.12,Math.cos(c2*(th*D2R-c3)));
    if(mu==='calf'&&A.kneeFlex>45) T*=0.75; // Gastrocnemius bei gebeugtem Knie verkürzt (Schätzung)
    return T;}
  const sc=(B.m/80)*(B.h/1.8);
  if(mu==='biceps'&&A.elbowFlex!=null) return 72*sc*Math.max(.15,Math.cos(1.0*(A.elbowFlex*D2R-1.13)));
  if(mu==='triceps'&&A.elbowFlex!=null) return 54*sc*Math.max(.15,Math.cos(0.9*(A.elbowFlex*D2R-0.96)));
  return null;
}

// ---------- demand at a joint ----------
function demand(j,f){
  const Mh=cross(sub(f.at,j.at),f.F), M=Mh+(j.extraM||0); const Fm=len(f.F)||1e-9;
  const extWorks=Math.sign(M)===j.fs;
  const fu=unit(f.F); const Q=add(f.at,mul(fu,dot(sub(j.at,f.at),fu)));
  const angle=j.disp!=null?j.disp:(j.key==='hip'?hipSigned(j.at,j.prox,j.dist):angAt(j.at,j.prox,j.dist));
  const k=j.share??1, addT=j.addT||0; // addT: zusätzliches Moment außerhalb der Seitenansicht (z. B. seitlich abgespreizter Arm)
  return{muscle:(addT>Math.abs(M)*k||extWorks)?j.ext:j.flex,torque:Math.abs(M)*k+addT,arm:Math.abs(Mh)/Fm,Q,angle,extra:j.extraM?Math.abs(j.extraM)*k:0,share:j.share};
}
function sagAngles(P){
  const o={};
  if(P.K&&P.H&&P.A) o.kneeFlex=180-angAt(P.K,P.H,P.A);
  if(P.H&&P.Sh&&P.K) o.hipFlex=180-hipSigned(P.H,P.Sh,P.K);
  if(P.E&&P.Sh&&P.hand) o.elbowFlex=180-angAt(P.E,P.Sh,P.hand);
  if(P.A&&P.K&&P.ball) o.dorsi=90-angAt(P.A,P.K,P.ball);
  return o;
}
function chain(H,a,B){
  const Sh=add(H,mul(dir(a.aT),B.Lt)); const head=add(Sh,mul(dir(a.aT+(a.headTilt||0)),B.head+0.075));
  const K=add(H,mul(dir(a.aTh),B.Lth)); const A=add(K,mul(dir(a.aSh),B.Ls));
  const fd=dir(a.aFt), up=dir(a.aSh+180);
  const ball=add(A,add(mul(fd,0.125*B.h/1.8),mul(up,-0.04)));
  const toe=add(ball,mul(fd,0.035)); const heel=add(A,add(mul(fd,-0.045),mul(up,-0.04)));
  const E=add(Sh,mul(dir(a.aU),B.Lu)); const hand=add(E,mul(dir(a.aF),B.Lf+0.04));
  return{H,Sh,head,K,A,ball,toe,heel,E,hand};
}
const JS={
  knee:P=>({key:'knee',at:P.K,prox:P.H,dist:P.A,fs:-1,ext:'quad',flex:'ham',seg:[P.K,P.A]}),
  elbow:P=>({key:'elbow',at:P.E,prox:P.Sh,dist:P.hand,fs:1,ext:'triceps',flex:'biceps',seg:[P.E,P.hand]}),
  shoulder:P=>({key:'shoulder',at:P.Sh,prox:P.H,dist:P.E,fs:1,ext:'lat',flex:'frontdelt',seg:[P.Sh,P.E]}),
  hip:P=>({key:'hip',at:P.H,prox:P.Sh,dist:P.K,fs:1,ext:'glute',flex:'hipflex',seg:[P.H,P.K]}),
  trunk:P=>({key:'trunk',at:P.H,prox:P.K,dist:P.Sh,fs:-1,ext:'erector',flex:'abs',seg:[P.H,P.Sh]}),
  ankle:P=>({key:'ankle',at:P.A,prox:P.K,dist:P.ball,fs:1,ext:'calf',flex:'tibialis',seg:[P.A,P.ball]})
};

// resistance shape helpers
const primeShape=(u,set)=>{const pk=(set-1)/4;return 0.55+0.45*Math.exp(-((u-pk)**2)/(2*0.24*0.24));};
function arcFrom(P0,P1,R,hint){
  const c=len(sub(P1,P0)); R=Math.max(R,c/2+0.02);
  const m=mul(add(P0,P1),.5); let n=ccw(unit(sub(P1,P0))); if(dot(n,V(hint[0],hint[1]))<0) n=mul(n,-1);
  const Pv=add(m,mul(n,Math.sqrt(R*R-c*c/4)));
  const f0=angOf(sub(P0,Pv)); let f1=f0+wrap(angOf(sub(P1,Pv))-f0);
  return{Pv,R,f0,f1};
}


// Prime Torque Arm: drei Scheibenaufnahmen (Anfang/Mitte/Ende), Programme 1–5
const PRIME_PRESETS=[['1 · Mitte',{wB:0,wM:20,wE:0}],['2 · Ende',{wB:0,wM:0,wE:20}],['3 · Anfang',{wB:20,wM:0,wE:0}],['4 · Mitte+Ende',{wB:0,wM:20,wE:20}],['5 · Mitte+Anfang',{wB:20,wM:20,wE:0}]];
const primeParams=()=>[{id:'prog',type:'preset',label:'Prime-Programm (Schnellauswahl)',opts:PRIME_PRESETS},
  {id:'wB',label:'Scheiben auf Aufnahme „Anfang“',min:0,max:120,step:2.5,val:0,unit:' kg',ends:['leer','120 kg']},
  {id:'wM',label:'Scheiben auf Aufnahme „Mitte“',min:0,max:120,step:2.5,val:20,unit:' kg',ends:['leer','120 kg']},
  {id:'wE',label:'Scheiben auf Aufnahme „Ende“',min:0,max:120,step:2.5,val:0,unit:' kg',ends:['leer','120 kg']}];
// Prime Torque Arm: drei Aufnahmen mit festem Winkelversatz; jede Scheibenlast wirkt mit ihrem eigenen Schwerkraft-Hebel
function primeHorns(Pv,cur,mid,start,end,rp,p,rotSgn){
  const hb=rotSgn>0?-mid:180-mid; const sg=v=>Math.sign(wrap(v))||1;
  const defs=[['B',sg(mid-start)*45,0.82],['M',0,1],['E',sg(mid-end)*45,0.82]];
  let tau=0; const horns=defs.map(([k,off,rr])=>{const pos=add(Pv,mul(dir(cur+hb+off),rp*rr)); const w=+(p['w'+k]||0);
    const ti=-rotSgn*cross(sub(pos,Pv),V(0,-w*G)); tau+=ti; return{k,p:pos,on:w>0,w,tau:ti};});
  return{horns,tau,main:(horns.find(h=>h.on)||horns[1]).p};
}

// ================= MODELS =================
const MODELS={};

// ---------- 1) Geführte Beinübungen: Beinpresse, Hackenschmidt, Pendel, Belt Squat ----------
MODELS.sled={
  params(pre,mach){
    const ps=[];
    if(pre.kind==='legpress') ps.push({id:'back',label:'Rückenlehne',min:5,max:80,step:1,val:pre.back,unit:'°',ends:['flach','steil']});
    ps.push({id:'u',label:pre.kind==='legpress'?'Fußposition auf der Plattform':'Fußposition (vor/zurück)',min:-12,max:pre.design&&pre.design.includes('pend')?36:22,step:1,val:pre.u,unit:' cm',
      ends:pre.kind==='legpress'?['tief · Quads','hoch · Gesäß']:['weiter hinten · Quads','weiter vorn · Gesäß']});
    if(pre.arc&&pre.res==='grav'&&pre.prime) ps.push(...primeParams()); else if(pre.arc&&pre.res==='grav') ps.push({id:'horn',label:'Lage der Scheibenaufnahme',min:-40,max:40,step:1,val:0,unit:'°',ends:['früher schwer','später schwer']});
    return ps;
  },
  xLabel:'Kniebeugung', ratio:true,
  posLabels:['gestreckt','tief'],
  defaultLoad(pre,mach){return pre.prime?40:(pre.res==='stack'?120:(pre.kind==='legpress'?160:80))},
  build(t,pre,p,B,W){
    const kind=pre.kind, L=B.Lth+B.Ls, ankOff=0.075;
    let gAng, aT0, fixHip=kind==='legpress';
    if(kind==='legpress'){gAng=pre.a+180; aT0=180-p.back;}
    else if(kind==='belt'){gAng=90; aT0=82;}
    else {gAng=180-pre.e; aT0=gAng;}
    const g=dir(gAng), n=ccw(g), u=p.u/100;
    const Dmax=0.965*L, Dmin=(kind==='legpress'?0.47:0.52)*L;
    const relAt=tt=>{const D=lerp(Dmax,Dmin,tt);const s=ankOff+Math.sqrt(Math.max(1e-4,D*D-u*u));return add(mul(g,s),mul(n,u));};
    // moving point relative to fixed point
    const mv=tt=>fixHip?mul(relAt(tt),-1):relAt(tt);
    const H0=V(0,0.55), F0=V(0,kind==='belt'?0.04:0.16);
    const base=fixHip?H0:F0;
    const pdirS=dir(kind==='belt'?0:18), u0=(pre.u||0)/100; let slide=0, plateS=null, railS=null;
    let P, pushdir, arc=null, aT=aT0, Fmag, horns=null;
    if(pre.arc&&pre.arc.pivotRel&&!fixHip){
      const Ht=mv(0), Pv=add(Ht,V(pre.arc.pivotRel[0],pre.arc.pivotRel[1])), R=len(sub(Ht,Pv)), f0=angOf(sub(Ht,Pv));
      const A0=V(0,ankOff), D=lerp(Dmax,Dmin,t), dist=ph=>len(sub(add(Pv,mul(dir(ph),R)),A0));
      let lo=f0, hi=f0; {let best=1e9; for(let k=0;k<=110;k+=2){const dd=dist(f0+k); if(dd<best){best=dd;hi=f0+k;}}} for(let i=0;i<40;i++){const mid=(lo+hi)/2; if(dist(mid)>D) lo=mid; else hi=mid;}
      const phi=(lo+hi)/2; P=add(Pv,mul(dir(phi),R));
      aT=aT0+(phi-f0)*(pre.arc.torsoRot??1);
      pushdir=mul(dir(phi+90),-1); // Bewegungsrichtung der Hüfte auf dem Kreisbogen
      arc={Pv,R,f0,f1:f0+100,phi,pushRot:-1};
    }else if(pre.arc&&fixHip){
      // Hebel-Beinpresse: Plattform = starrer Körper, der sich um den Drehpunkt dreht. Drehpunkt und
      // Plattform hängen nur von der Maschine ab; der Fuß steht während der ganzen Bewegung an derselben
      // Stelle der Plattform (Fußposition u verschiebt nur diese Kontaktstelle).
      const C=tt=>mul(g,-(ankOff+lerp(Dmax,Dmin,tt)));
      arc=arcFrom(C(0),C(1),pre.arc.R,pre.arc.hint);
      const sr=Math.sign(arc.f1-arc.f0)||1, C0=C(0), fd0=mul(dir(arc.f0+90),sr), pl0=cw(fd0);
      const off=mul(pl0,Math.sign(dot(pl0,mul(n,-1)))||1);
      const Fr=add(C0,mul(off,u)), Ar=add(add(Fr,mul(fd0,ankOff)),mul(pl0,-0.04));
      const rp=(X,k)=>add(arc.Pv,rot(sub(X,arc.Pv),sr*k*D2R)), dist=k=>len(rp(Ar,k));
      const D=lerp(Dmax,Dmin,t); let k0=null;
      for(let k=-90;k<150;k+=1){ if(dist(k)>=D&&dist(k+1)<D){k0=k;break;} }
      let k1;
      if(k0==null){ let best=1e9; for(let k=-90;k<=150;k+=0.5){const e=Math.abs(dist(k)-D); if(e<best){best=e;k1=k;}} }
      else { let lo=k0,hi=k0+1; for(let i=0;i<40;i++){const mid=(lo+hi)/2; if(dist(mid)>=D) lo=mid; else hi=mid;} k1=(lo+hi)/2; }
      const psi=sr*k1, fdr=rot(fd0,psi*D2R);
      P=rp(Fr,k1); pushdir=mul(fdr,-1);
      arc.phi=arc.f0+psi; arc.pushRot=-sr; arc.plateC=rp(C0,k1);
    }else if(pre.arc){
      arc=arcFrom(mv(0),mv(1),pre.arc.R,pre.arc.hint);
      const phi=lerp(arc.f0,arc.f1,t); P=add(arc.Pv,mul(dir(phi),arc.R));
      const sgn=-Math.sign(arc.f1-arc.f0); pushdir=mul(dir(phi+90),sgn);
      if(!fixHip) aT=aT0+(phi-arc.f0);
      arc.phi=phi; arc.pushRot=sgn;
    }else{ P=mv(t); pushdir=fixHip?mul(g,-1):g;
      if(!fixHip){ // feste Schiene: nur die Fußstellung wandert auf der Standfläche
        const dn=dot(pdirS,n); if(Math.abs(dn)>0.2){ slide=(u0-u)/dn; plateS=add(F0,mul(pdirS,(u0-0.05)/dn)); railS=add(F0,mul(n,u0)); }
      }
    }
    const fdir=fixHip?mul(pushdir,-1):pushdir; // force on the foot
    let H,Fc; if(fixHip){H=H0;Fc=add(H0,P);}else{Fc=add(F0,mul(pdirS,slide));H=add(Fc,P);}
    const fd=cw(fdir); // toe direction along platform
    const A=add(add(Fc,mul(fdir,ankOff)),mul(fd,-0.04));
    const K=ik(H,A,B.Lth,B.Ls).ccw;
    const Sh=add(H,mul(dir(aT),B.Lt)); const head=add(Sh,mul(dir(aT),B.head+0.075));
    const toe=add(add(Fc,mul(fd,0.11)),mul(fdir,0.025)), heel=add(add(Fc,mul(fd,-0.07)),mul(fdir,0.025));
    let hand; if(fixHip) hand=add(H,mul(dir(aT-90),0.1)); else hand=add(add(Sh,mul(dir(aT-90),0.14)),mul(dir(aT),0.06));
    const E=ik(Sh,hand,B.Lu,B.Lf).cw;
    // force magnitude
    let horn=null;
    if(arc&&pre.res==='grav'){
      const Pv=add(base,arc.Pv); const phm=(arc.f0+arc.f1)/2; const hb=arc.pushRot>0?-phm:180-phm;
      let hornAng=pre.arc.hornAng||0;
      if(pre.arc.pivotRel&&pre.arc.hornMode==='arm'){ // Arm verläuft über die Schulterauflage
        const Ht=mv(0), Shs=add(add(Ht,mul(dir(aT0),B.Lt+0.2)),mul(dir(aT0+90),0.12)); hornAng+=wrap(angOf(sub(Shs,arc.Pv))-arc.f0); arc.armOff=hornAng; }
      const ha=pre.arc.hornMode?arc.phi+(pre.arc.hornMode==='arm'?0:180)+hornAng:arc.phi+hb;
      horn=add(Pv,mul(dir(ha+(p.horn||0)),pre.arc.rp));
      let tr=-arc.pushRot*cross(sub(horn,Pv),V(0,-W*G));
      if(pre.prime&&!pre.arc.hornMode){const ph=primeHorns(Pv,arc.phi,phm,arc.f1,arc.f0,pre.arc.rp,p,arc.pushRot); tr=ph.tau; horns=ph.horns; horn=ph.main;}
      const dl=Math.abs(cross(sub(Pv,Fc),fdir)); Fmag=tr/Math.max(0.15,dl);
    }else if(pre.res==='stack') Fmag=W*G;
    else { const moving=fixHip?mul(fdir,-1):fdir; Fmag=W*G*Math.max(0,moving.y); }
    const F={at:Fc,F:mul(fdir,Fmag)};
    const pts={H,K,A,Sh,head,E,hand,toe,heel,ball:Fc};
    const joints=[JS.hip(pts),JS.knee(pts)];
    const hipA=angAt(H,Sh,K);
    let warn='';
    if(kind==='legpress'&&hipA<52) warn='Hüftwinkel unter etwa 50°: Das Becken kippt ab und die Lendenwirbelsäule rundet sich. Weniger tief gehen, Füße tiefer setzen oder die Lehne flacher stellen.';
    const bb=[H,K,A,Sh,head,Fc,toe];
    const plN=cw(fdir), Pc=arc&&arc.plateC?add(base,arc.plateC):add(Fc,mul(plN,dot(sub(H,Fc),plN)));
    const mach={type:'sled',kind,fixHip,fdir,Fc,Pc,H,aT,arc:arc?{...arc,Pv:add(base,arc.Pv)}:null,horn,horns,g,res:pre.res,Sh,design:pre.design,u,L,Dmax,Dmin,ankOff,t,plateS,railS};
    if(arc) bb.push(mach.arc.Pv); if(horn) bb.push(add(horn,V(.25,.25)),add(horn,V(-.25,-.25)));
    return{pts,force:F,joints,machine:mach,warn,bb,ang:sagAngles(pts),x:180-angAt(K,H,A),
      loadLabel:Math.round(Math.abs(Fmag)/G)+' kg wirksam',assist:Fmag<0};
  },
  tip(pre){
    if(pre.kind==='legpress') return 'Die Last wirkt entlang der Schlittenachse. Ihr senkrechter Abstand zum Hüftgelenk ist der Gesäß-Hebel und bleibt über die ganze Bewegung gleich – er hängt nur von der Fußposition ab. Der Knie-Hebel wächst dagegen mit der Tiefe. Fuß hoch: mehr Gesäß, Fuß tief: mehr Quadrizeps. Die Rückenlehne ändert den Hüftwinkel, also wie weit das Gesäß gedehnt wird.'+(pre.arc?' Bei einer Hebel-Beinpresse dreht sich die Plattform um einen Drehpunkt: Kraftrichtung und wirksame Last ändern sich über den Weg.':'');
    if(pre.kind==='belt') return 'Beim Belt Squat hängt die Last am Becken. Der Rücken wird nicht axial belastet, und der Oberkörper trägt kein Gewicht. Hüft- und Kniehebel ergeben sich aus der Lage der Hüfte zur senkrechten Kraftlinie über dem Mittelfuß.';
    return 'Bei geführten Kniebeugen wirkt die Last entlang der Führung. Stehen die Füße weiter vorn, liegt die Hüfte weiter von der Kraftlinie entfernt: mehr Gesäß. Stehen sie weiter hinten, wandern die Knie vor die Linie: mehr Quadrizeps.'+(pre.arc?' Beim Pendel- oder Hebelsystem bewegt sich die Schulterauflage auf einem Kreisbogen. Damit kippt die Kraftrichtung über den Weg, und die wirksame Last hängt von der Lage der Scheiben zum Drehpunkt ab.':'');
  }
};

// ---------- 2) Eingelenk-Maschinen ----------
const SJ={
  legext:{joint:'knee',view:'side',x:'kneeFlex',xLabel:'Kniebeugung',pos:['gebeugt','gestreckt'],Reff:.17,rp:.45,load:60,
    params:pre=>[{id:'back',label:'Rückenlehne geneigt',min:0,max:70,step:1,val:pre.back??15,unit:'°',ends:['aufrecht','zurückgelehnt · Rectus femoris länger']}],
    pose(u,p,B,pre){const st=pre.standing; const H=V(0,st?0.98:0.62);
      const flex=lerp(100,5,u);
      const a=st?{aT:86,aTh:-80,aU:-95,aF:-60}:{aT:90+p.back,aTh:0,aU:-100,aF:-70};
      a.aSh=a.aTh-flex; a.aFt=a.aSh+90; const P=chain(H,a,B);
      const pads=st?[[add(P.H,V(0.12,-0.1)),add(P.K,V(0.1,0.05))]]:[[add(H,V(-0.08,-0.09)),add(P.K,V(-0.06,-0.09))],[add(H,mul(dir(a.aT+90),0.12)),add(P.Sh,mul(dir(a.aT+90),0.12))]];
      if(st) P.K2=add(H,V(0,-B.Lth)),P.A2=add(P.K2,V(0,-B.Ls));
      return{P,pads,padD:.85*B.Ls,floorY:0};},
    tip:'Der Hebelarm am Schienbeinpolster bleibt fast gleich, die Maschine steuert die Last über Nocke oder Hebel. Der Quadrizeps ist in mittlerer Beugung (rund 60–70°) am stärksten. Lehnst du dich zurück, wird der zweigelenkige Rectus femoris an der Hüfte gedehnt.'},
  legcurl_seated:{joint:'knee',view:'side',x:'kneeFlex',xLabel:'Kniebeugung',pos:['gestreckt','gebeugt'],Reff:.13,rp:.4,load:45,
    params:pre=>[{id:'back',label:'Rückenlehne',min:-15,max:30,step:1,val:0,unit:'°',ends:['nach vorn · Hüfte stark gebeugt','zurück']}],
    pose(u,p,B){const H=V(0,0.62); const flex=lerp(0,105,u);
      const a={aT:90+p.back,aTh:0,aU:-80,aF:-30}; a.aSh=a.aTh-flex; a.aFt=a.aSh+90; const P=chain(H,a,B);
      return{P,pads:[[add(H,V(-0.08,-0.09)),add(P.K,V(-0.06,-0.09))],[add(H,V(0.1,0.1)),add(P.K,V(-0.04,0.1))],[add(H,mul(dir(a.aT+90),0.12)),add(P.Sh,mul(dir(a.aT+90),0.12))]],padD:.88*B.Ls,floorY:0};},
    tip:'Sitzend ist die Hüfte stark gebeugt, die zweigelenkigen Beinbeuger arbeiten deshalb in gedehnter Position. Maeo et al. (2021) fanden im Sitzen deutlich mehr Muskelwachstum der Hamstrings als im Liegen: +14 % gegenüber +9 % Volumen.'},
  legcurl_prone:{joint:'knee',view:'side',x:'kneeFlex',xLabel:'Kniebeugung',pos:['gestreckt','gebeugt'],Reff:.13,rp:.4,load:40,
    params:pre=>[{id:'hip',label:'Hüftbeugung durch die Liege',min:0,max:50,step:1,val:30,unit:'°',ends:['flach','stark geknickt']}],
    pose(u,p,B){const H=V(0,0.72); const flex=lerp(0,110,u);
      const a={aT:0,aTh:180+p.hip,aU:-50,aF:-15}; a.aSh=a.aTh-flex; a.aFt=a.aSh+90; const P=chain(H,a,B);
      return{P,pads:[[add(H,V(0.05,-0.12)),add(P.Sh,V(0.05,-0.12))],[add(H,mul(dir(a.aTh-90),0.1)),add(P.K,mul(dir(a.aTh-90),0.1))]],padD:.88*B.Ls,floorY:0};},
    tip:'Liegend ist die Hüfte nur leicht gebeugt (in der Studie etwa 30°), die Beinbeuger sind damit kürzer als im Sitzen. Ein stärker geknicktes Polster dehnt sie mehr. Die Kraft der Kniebeuger ist nahe der Streckung am größten (Anderson et al. 2007: etwa 30° Beugung).'},
  legcurl_standing:{joint:'knee',view:'side',x:'kneeFlex',xLabel:'Kniebeugung',pos:['gestreckt','gebeugt'],Reff:.13,rp:.4,load:30,
    params:pre=>[{id:'hip',label:'Hüftbeugung',min:0,max:45,step:1,val:15,unit:'°',ends:['aufrecht','vorgebeugt']}],
    pose(u,p,B){const H=V(0,0.98); const flex=lerp(0,105,u);
      const a={aT:84,aTh:-90+p.hip,aU:-60,aF:-10}; a.aSh=a.aTh-flex; a.aFt=a.aSh+90; const P=chain(H,a,B);
      P.K2=add(H,V(0,-B.Lth)); P.A2=add(P.K2,V(0,-B.Ls));
      return{P,pads:[[add(H,V(0.13,-0.05)),add(P.K,V(0.1,0.05))]],padD:.88*B.Ls,floorY:0};},
    tip:'Stehend lässt sich die Hüftbeugung frei wählen. Je weiter du dich vorbeugst, desto länger sind die zweigelenkigen Beinbeuger.'},
  biceps:{joint:'elbow',view:'side',x:'elbowFlex',xLabel:'Ellbogenbeugung',pos:['gestreckt','gebeugt'],Reff:.08,rp:.35,load:30,
    params:pre=>[{id:'arm',label:'Oberarm-Polster',min:0,max:85,step:1,val:45,unit:'°',ends:['am Körper','weit vorn']}],
    pose(u,p,B){const H=V(0,0.55); const flex=lerp(15,132,u);
      const a={aT:80,aTh:0,aSh:-90,aFt:0,aU:-90+p.arm}; a.aF=a.aU+flex; const P=chain(H,a,B);
      const ud=dir(a.aU); return{P,pads:[[add(add(P.Sh,mul(ud,0.06)),mul(cw(ud),0.07)),add(add(P.E,mul(ud,0.02)),mul(cw(ud),0.07))],[add(H,V(-0.1,-0.09)),add(P.K,V(-0.1,-0.09))]],padD:.9*(B.Lf+.04),floorY:0};},
    tip:'Bei der Bizepsmaschine liegt der Oberarm auf dem Polster. Der Winkel des Polsters verschiebt, wo die Last im Verhältnis zur Bizeps-Kraftkurve sitzt. Die Ellbogenbeuger sind in mittlerer Beugung am stärksten und verlieren in der verkürzten Endposition deutlich Kraft (Tsunoda et al. 1993).'},
  biceps_over:{joint:'elbow',view:'side',x:'elbowFlex',xLabel:'Ellbogenbeugung',pos:['gestreckt','gebeugt'],Reff:.08,rp:.35,load:25,
    params:pre=>[{id:'arm',label:'Oberarm-Höhe',min:60,max:130,step:1,val:100,unit:'°',ends:['tiefer','über Kopf']}],
    pose(u,p,B){const H=V(0,0.55); const flex=lerp(10,125,u);
      const a={aT:90,aTh:0,aSh:-90,aFt:0,aU:-90+p.arm}; a.aF=a.aU+flex; const P=chain(H,a,B);
      return{P,pads:[[add(H,V(-0.1,-0.09)),add(P.K,V(-0.1,-0.09))]],padD:.9*(B.Lf+.04),floorY:0};},
    tip:'Mit erhobenem Oberarm ist der lange Bizepskopf an der Schulter verkürzt. Der Ellbogen arbeitet ähnlich wie beim normalen Curl, die Muskellänge ist aber eine andere.'},
  triceps:{joint:'elbow',view:'side',x:'elbowFlex',xLabel:'Ellbogenbeugung',pos:['gebeugt','gestreckt'],Reff:.09,rp:.35,load:35,
    params:pre=>[{id:'arm',label:'Oberarm-Polster',min:0,max:80,step:1,val:35,unit:'°',ends:['am Körper','weit vorn']}],
    pose(u,p,B){const H=V(0,0.55); const flex=lerp(125,10,u);
      const a={aT:84,aTh:0,aSh:-90,aFt:0,aU:-90+p.arm}; a.aF=a.aU+flex; const P=chain(H,a,B);
      const ud=dir(a.aU); return{P,pads:[[add(add(P.Sh,mul(ud,0.06)),mul(cw(ud),0.07)),add(add(P.E,mul(ud,0.02)),mul(cw(ud),0.07))],[add(H,V(-0.1,-0.09)),add(P.K,V(-0.1,-0.09))]],padD:.88*(B.Lf+.04),floorY:0};},
    tip:'Mit dem Oberarm vor dem Körper ist der lange Trizepskopf nur mäßig gedehnt. Für mehr Dehnung eignet sich die Überkopf-Variante.'},
  triceps_over:{joint:'elbow',view:'side',x:'elbowFlex',xLabel:'Ellbogenbeugung',pos:['gebeugt','gestreckt'],Reff:.09,rp:.35,load:30,
    params:pre=>[{id:'arm',label:'Oberarm-Höhe',min:120,max:185,step:1,val:170,unit:'°',ends:['vor dem Kopf','über Kopf']}],
    pose(u,p,B){const H=V(0,0.55); const flex=lerp(140,15,u);
      const a={aT:94,aTh:0,aSh:-90,aFt:0,aU:-90+p.arm}; a.aF=a.aU+flex; const P=chain(H,a,B);
      return{P,pads:[[add(H,mul(dir(a.aT+90),0.12)),add(P.Sh,mul(dir(a.aT+90),0.12))],[add(H,V(-0.1,-0.09)),add(P.K,V(-0.1,-0.09))]],padD:.88*(B.Lf+.04),floorY:0};},
    tip:'Über Kopf ist der lange Trizepskopf maximal gedehnt. Maeo et al. (2022): nach 12 Wochen +28,5 % Volumen im langen Kopf über Kopf gegenüber +19,6 % beim Pushdown, insgesamt +19,9 % gegenüber +13,9 %.'},
  pullover:{joint:'shoulder',view:'side',x:'shFlex',xLabel:'Schulterbeugung',pos:['über Kopf','unten'],Reff:.13,rp:.4,load:50,
    params:pre=>[],
    pose(u,p,B){const H=V(0,0.55); const sf=lerp(172,8,u);
      const a={aT:90,aTh:0,aSh:-90,aFt:0,aU:-90+sf}; a.aF=a.aU+95; const P=chain(H,a,B);
      return{P,pads:[[add(H,mul(dir(a.aT+90),0.12)),add(P.Sh,mul(dir(a.aT+90),0.12))],[add(H,V(-0.1,-0.09)),add(P.K,V(-0.1,-0.09))]],padD:.92*B.Lu,floorY:0,disp:sf};},
    tip:'Die Überzugmaschine trainiert die Schulterstreckung isoliert, ohne den Bizeps als begrenzenden Faktor. Über Kopf ist der Latissimus am stärksten gedehnt. Die Nocke bestimmt, wo es am schwersten ist.'},
  backext:{joint:'trunk',view:'side',x:'trunkFlex',xLabel:'Rumpfbeugung',pos:['vorgebeugt','aufrecht'],Reff:.25,rp:.5,load:60,
    params:pre=>[],
    pose(u,p,B){const H=V(0,0.62); const tf=lerp(55,-10,u);
      const a={aT:90-tf,aTh:0,aSh:-90,aFt:0,aU:-90-tf*0.3,aF:-40}; const P=chain(H,a,B);
      return{P,pads:[[add(H,V(-0.08,-0.09)),add(P.K,V(-0.06,-0.09))],[add(P.K,V(0.02,0.1)),add(P.K,V(-0.16,0.1))]],padD:.82*B.Lt,floorY:0,disp:tf};},
    tip:'Der Drehpunkt liegt auf Höhe der Hüfte, das Polster am oberen Rücken. Gearbeitet wird von Gesäß und Rückenstrecker gemeinsam. Für die Rumpfstrecker fehlen gute Kraft-Winkel-Daten, darum zeigt die App hier nur absolute Werte.'},
  crunch:{joint:'trunk',view:'side',x:'trunkFlex',xLabel:'Rumpfbeugung',pos:['aufrecht','eingerollt'],Reff:.2,rp:.45,load:45,
    params:pre=>[],
    pose(u,p,B){const H=V(0,0.62); const tf=lerp(-12,55,u);
      const a={aT:90-tf,aTh:0,aSh:-90,aFt:0,aU:-90-tf+150,aF:-90-tf+150-150}; const P=chain(H,a,B);
      return{P,pads:[[add(H,V(-0.08,-0.09)),add(P.K,V(-0.06,-0.09))]],padD:.78*B.Lt,floorY:0,disp:tf};},
    tip:'Beim Crunch rollt sich der Rumpf ein. Startest du leicht überstreckt, arbeitet der gerade Bauchmuskel auch in der gedehnten Position.'},
  glutekick:{joint:'hip',view:'side',x:'hipFlex',xLabel:'Hüftbeugung',pos:['gebeugt','gestreckt'],Reff:.2,rp:.45,load:40,
    params:pre=>[{id:'lean',label:'Oberkörper-Neigung',min:20,max:80,step:1,val:50,unit:'°',ends:['aufrecht','stark vorgebeugt']}],
    pose(u,p,B){const H=V(0,0.98); const hf=lerp(95,-15,u);
      const a={aT:90-p.lean}; a.aTh=a.aT-180+hf; a.aSh=a.aTh-90; a.aFt=a.aSh+90; a.aU=a.aT-150; a.aF=a.aU+40; const P=chain(H,a,B);
      P.K2=add(H,V(0,-B.Lth)); P.A2=add(P.K2,V(0,-B.Ls));
      return{P,pads:[[add(H,mul(dir(a.aT-90),0.14)),add(P.Sh,mul(dir(a.aT-90),0.14))]],padD:.9*B.Lth,floorY:0};},
    tip:'Mit gebeugtem Knie sind die Beinbeuger an der Hüftstreckung kaum beteiligt, das Gesäß übernimmt. Die Hüftstrecker sind in Hüftbeugung am stärksten (Anderson et al. 2007: Spitze um etwa 50°).'},
  calf_stand:{joint:'ankle',view:'side',x:'dorsi',xLabel:'Dorsalflexion',pos:['Ferse unten','Zehenspitze'],closed:true,load:80,
    params:pre=>[],
    pose(u,p,B,pre){const d=lerp(25,-35,u); const ball=V(0.15,0.25); const Lf=0.11*B.h;
      const A=sub(ball,mul(dir(d),Lf)); const K=add(A,V(0,B.Ls)); let H,aT;
      if(pre.donkey){H=add(K,V(0,B.Lth));aT=5;} else {H=add(K,V(0,B.Lth));aT=90;}
      const a={aT,aTh:-90,aSh:-90,aFt:d,aU:pre.donkey?-60:-95,aF:pre.donkey?-80:-90};
      const P=chain(H,a,B); P.K=K;P.A=A;P.ball=ball;P.toe=add(ball,mul(dir(d),0.05));P.heel=add(A,add(mul(dir(d),-0.06),mul(dir(d-90),0.04)));
      return{P,pads:[],floorY:0,step:ball,loadAt:pre.donkey?H:P.Sh};},
    tip:'Die Last drückt über die Schultern nach unten, der Boden drückt am Fußballen nach oben. Der Hebel ist der waagerechte Abstand zwischen Sprunggelenk und Fußballen. Die Wadenmuskeln sind in gedehnter Position (Ferse tief) am stärksten.'},
  calf_seat:{joint:'ankle',view:'side',x:'dorsi',xLabel:'Dorsalflexion',pos:['Ferse unten','Zehenspitze'],closed:true,load:60,
    params:pre=>[],
    pose(u,p,B){const d=lerp(25,-35,u); const ball=V(0.22,0.18); const Lf=0.11*B.h;
      const A=sub(ball,mul(dir(d),Lf)); const K=add(A,V(0,B.Ls)); const H=add(K,V(-B.Lth,0));
      const a={aT:90,aTh:0,aSh:-90,aFt:d,aU:-75,aF:-10};
      const P=chain(H,a,B); P.K=K;P.A=A;P.ball=ball;P.toe=add(ball,mul(dir(d),0.05));P.heel=add(A,add(mul(dir(d),-0.06),mul(dir(d-90),0.04)));
      return{P,pads:[[add(H,V(-0.08,-0.09)),add(K,V(0.0,-0.09))]],floorY:0,step:ball,loadAt:add(K,V(0,0.06))};},
    tip:'Mit gebeugtem Knie ist der zweigelenkige Gastrocnemius verkürzt und kann wenig Kraft entwickeln. Die Arbeit verlagert sich auf den Soleus. Die App schätzt dafür 25 % weniger Wadenkraft.'},
  latraise:{joint:'shAbd',view:'front',x:'disp',xLabel:'Abduktion',pos:['unten','oben'],Reff:.1,rp:.35,load:25,params:pre=>[],
    tip:'Die Seithebemaschine belastet die seitliche Schulter über ein Polster am Oberarm. Bei freien Kurzhanteln ist es oben am schwersten (Arm waagerecht). Eine Nocke kann die Last auch unten früh aufbauen.'},
  fly:{joint:'shHz',view:'top',x:'disp',xLabel:'Horizontale Beugung',pos:['geöffnet','geschlossen'],Reff:.12,rp:.4,load:40,params:pre=>[],
    tip:'Bei der Butterfly-Maschine kommt der Widerstand über die Nocke, die Schwerkraft spielt keine Rolle. Darum lässt sich die Last auch in der gedehnten Position voll halten, anders als bei Kurzhantel-Flys, wo sie dort fast verschwindet.'},
  revfly:{joint:'shHz',view:'top',x:'disp',xLabel:'Horizontale Beugung',pos:['vorn','geöffnet'],Reff:.12,rp:.4,load:30,params:pre=>[],
    tip:'Butterfly Reverse trainiert die hintere Schulter und die Schulterblattmuskeln. Die Last sollte auch in der geöffneten Endposition noch spürbar sein.'},
  abd:{joint:'hipAbd',view:'top',x:'disp',xLabel:'Abduktion',pos:['geschlossen','geöffnet'],Reff:.15,rp:.4,load:50,params:pre=>[],
    tip:'Sitzend mit gebeugter Hüfte arbeiten vor allem Gluteus medius und minimus sowie die oberen Fasern des Gluteus maximus. Ein vorgebeugter Oberkörper verstärkt den Anteil des Gesäßes.'},
  add:{joint:'hipAbd',view:'top',x:'disp',xLabel:'Abduktion',pos:['geöffnet','geschlossen'],Reff:.15,rp:.4,load:50,params:pre=>[],
    tip:'Die Adduktoren, vor allem der Adductor magnus, sind in weiter Öffnung gedehnt. Dort sollte die Maschine die Last schon voll aufbauen.'}
};
// planar poses
function planarPose(m,u,B){
  const sh=0.19*B.h/1.8;
  if(m==='latraise'){const abd=lerp(8,95,u); const ShR=V(sh,1.42*B.h/1.8); const aU=-90+abd; const E=add(ShR,mul(dir(aU),B.Lu)); const hand=add(E,mul(dir(aU+12),B.Lf+.04));
    return{P:{ShR,E,hand,C:V(0,0.95*B.h/1.8)},jspec:{key:'shAbd',at:ShR,prox:V(0,0.95*B.h/1.8),dist:E,fs:1,ext:'lat',flex:'deltlat',seg:[ShR,E],disp:abd},padD:.9*B.Lu,disp:abd};}
  if(m==='fly'||m==='revfly'){const th=m==='fly'?lerp(-18,82,u):lerp(85,-15,u); const ShR=V(sh,0); const E=add(ShR,mul(dir(th),B.Lu)); const hand=add(E,mul(dir(th+(m==='fly'?25:5)),B.Lf+.04));
    return{P:{ShR,E,hand,C:V(0,0)},jspec:{key:'shHz',at:ShR,prox:V(-0.3,0),dist:E,fs:1,ext:'reardelt',flex:'pec',seg:[ShR,E],disp:th},padD:(m==='fly'?.95*B.Lu:.95*(B.Lu+B.Lf)),disp:th};}
  if(m==='abd'||m==='add'){const ab=m==='abd'?lerp(0,45,u):lerp(45,0,u); const HR=V(0.1,0); const K=add(HR,mul(dir(90-ab),B.Lth));
    return{P:{HR,K,C:V(0,0)},jspec:{key:'hipAbd',at:HR,prox:V(0.1,-0.4),dist:K,fs:-1,ext:'add',flex:'abd',seg:[HR,K],disp:ab},padD:.92*B.Lth,disp:ab};}
}
MODELS.single={
  params(pre,mach){const d=SJ[pre.m]; const ps=d.params(pre).slice();
    if(!d.closed) ps.push({id:'pad',label:'Polsterposition am Arm bzw. Bein',min:-10,max:10,step:1,val:0,unit:' cm',ends:['näher am Gelenk','weiter vom Gelenk']});
    if(pre.res==='prime') ps.push({id:'prime',label:'Prime Smart Cam: Lastspitze',min:1,max:5,step:1,val:3,unit:'',fmt:v=>['','gedehnt','früh','Mitte','spät','verkürzt'][v],ends:['gedehnte Position','verkürzte Position']});
    if(pre.res==='lever'&&pre.prime) ps.push(...primeParams()); else if(pre.res==='lever') ps.push({id:'horn',label:'Lage des Scheibenhorns',min:-45,max:45,step:1,val:0,unit:'°',ends:['früher schwer','später schwer']});
    if(pre.res==='cam') ps.push({id:'cam',label:'Nockenprofil (Annahme)',min:0,max:100,step:5,val:70,unit:' %',fmt:v=>v+' % an Kraftkurve',ends:['gleichmäßig','folgt Kraftkurve']});
    return ps;},
  posLabels(pre){return SJ[pre.m].pos},
  defaultLoad(pre){return pre.prime?20:SJ[pre.m].load},
  build(t,pre,p,B,W,ctx){
    const d=SJ[pre.m]; let P,jspec,pose,view=d.view;
    const getPose=uu=>{
      if(view==='side'){const ps=d.pose(uu,p,B,pre); const js=JS[d.joint](ps.P); if(ps.disp!=null) js.disp=ps.disp; return{ps,js};}
      const pl=planarPose(pre.m,uu,B); return{ps:{P:pl.P,padD:pl.padD,disp:pl.disp,pads:[]},js:pl.jspec};
    };
    const cur=getPose(t); pose=cur.ps; P=pose.P; jspec=cur.js;
    const pts=P; let F, mech={type:'single',view,pre,pads:pose.pads||[],joint:jspec};
    if(d.closed){
      F={at:P.ball,F:V(0,W*G)}; mech.step=pose.step; mech.loadAt=pose.loadAt;
    }else{
      // direction of motion of the moving segment
      const a0=getPose(Math.max(0,t-0.01)).js, a1=getPose(Math.min(1,t+0.01)).js;
      const ang=js=>angOf(sub(js.seg[1],js.seg[0]));
      const sgn=Math.sign(wrap(ang(a1)-ang(a0)))||1;
      const sd=unit(sub(jspec.seg[1],jspec.seg[0])); const padD=Math.max(0.08,pose.padD+(p.pad||0)/100);
      const padPt=add(jspec.seg[0],mul(sd,padD));
      let tau; mech.res=pre.res;
      if(pre.res==='lever'){
        if(view==='side'){
          const mj=getPose(0.5).js, mj2=getPose(0.51).js; const am=angOf(sub(mj.seg[1],mj.seg[0]));
          const sm=Math.sign(wrap(angOf(sub(mj2.seg[1],mj2.seg[0]))-am))||1; const hb=sm>0?-am:180-am;
          const horn=add(jspec.at,mul(dir(angOf(sd)+hb+(p.horn||0)),d.rp)); const tg=cross(sub(horn,jspec.at),V(0,-W*G)); tau=-sgn*tg; mech.horn=horn;
          if(pre.prime){const a0=getPose(0).js,a1=getPose(1).js; const ph=primeHorns(jspec.at,angOf(sd),am,angOf(sub(a0.seg[1],a0.seg[0])),angOf(sub(a1.seg[1],a1.seg[0])),d.rp,p,sm);
            tau=ph.tau*sgn*sm; mech.horns=ph.horns.map(h=>({...h,tau:h.tau*sgn*sm})); mech.horn=ph.main;}
        }else{ const th=(t-0.5)*90+(p.horn||0); tau=W*G*d.rp*Math.cos(th*D2R); mech.leverVirt=th; }
      }else if(pre.res==='prime'){ tau=W*G*d.Reff*primeShape(t,p.prime); mech.camR=d.Reff*primeShape(t,p.prime); }
      else { const sh=ctx&&ctx.capShape?ctx.capShape(t):0.8; const k=(p.cam??70)/100; const f=(1-k)*0.8+k*sh; tau=W*G*d.Reff*f; mech.camR=d.Reff*f; }
      const f=-sgn*tau/padD;
      F={at:padPt,F:mul(ccw(sd),f)};
      mech.padPt=padPt; mech.sgn=sgn; mech.tau=tau;
    }
    const joints=[jspec];
    const ang=view==='side'?sagAngles(pts):{};
    if(pose.disp!=null) ang.disp=pose.disp;
    let x; if(d.x==='disp'||d.x==='shFlex'||d.x==='trunkFlex') x=pose.disp; else x=ang[d.x];
    const bb=Object.values(pts).filter(v=>v&&v.x!=null);
    if(view==='top'){bb.push(V(-0.75,-0.5),V(0.75,0.95));} if(view==='front'){bb.push(V(-0.8,0),V(0.8,1.95*B.h/1.8));}
    if(mech.horn) bb.push(add(mech.horn,V(.25,.25)),add(mech.horn,V(-.25,-.25)));
    return{pts,force:F,joints,machine:mech,warn:'',bb,ang,x,view,assist:mech.tau<0,
      loadLabel:d.closed?(W+' kg'):(Math.round(Math.abs(mech.tau))+' Nm am Gelenk'),loadTau:d.closed?null:Math.abs(mech.tau)};
  }
};

// ---------- 3) Drück- und Zugmaschinen ----------
MODELS.pushpull={
  params(pre){const ps=[{id:'back',label:pre.pull&&pre.back<0?'Brustpolster / Oberkörper':'Rückenlehne',min:-40,max:90,step:1,val:pre.back,unit:'°',ends:['vorgeneigt','zurückgelehnt']},
    {id:'pa',label:'Zug-/Druckrichtung zum Oberkörper',min:pre.pa-25,max:pre.pa+25,step:1,val:pre.pa,unit:'°',ends:['tiefer','höher']},
    {id:'flare',label:'Ellbogen seitlich abgespreizt',min:0,max:75,step:1,val:pre.pa<-50?0:(pre.pull?35:45),unit:'°',ends:['eng am Körper','weit abgespreizt']}];
    if(pre.res==='prime') ps.push({id:'prime',label:'Prime Smart Cam: Lastspitze',min:1,max:5,step:1,val:3,unit:'',fmt:v=>['','gedehnt','früh','Mitte','spät','verkürzt'][v],ends:['gedehnte Position','verkürzte Position']});
    if(pre.res==='lever'&&pre.prime) ps.push(...primeParams()); else if(pre.res==='lever') ps.push({id:'horn',label:'Lage des Scheibenhorns',min:-45,max:45,step:1,val:0,unit:'°',ends:['früher schwer','später schwer']});
    return ps;},
  xLabel:'Bewegungsweg', ratio:false,
  posLabels(pre){return pre.pull?['Arme lang','herangezogen']:['an der Brust','ausgestreckt']},
  defaultLoad(pre){return pre.prime?20:(pre.pull?60:(pre.res==='lever'?40:50))},
  build(t,pre,p,B,W){
    const H=V(0,0.6), aT=90+p.back; const td=dir(aT), ant=dir(aT-90), dn=dir(aT+180);
    const Sh=add(H,mul(td,B.Lt));
    const pdir=aT-90+p.pa, reach=B.Lu+B.Lf+0.04;
    let near;
    if(pre.pull) near=p.pa>45?add(add(Sh,mul(ant,0.14)),mul(td,0.02)):add(add(Sh,mul(ant,0.2)),mul(dn,0.2));
    else near=p.pa<-50?add(add(Sh,mul(ant,0.24)),mul(dn,0.12)):(p.pa>45?add(add(Sh,mul(ant,0.13)),mul(td,0.06)):add(add(Sh,mul(ant,0.14)),mul(dn,0.15)));
    const LuE=B.Lu*Math.cos((p.flare||0)*D2R);
    const far=(!pre.pull&&p.pa>45)?add(add(Sh,mul(ant,0.08)),mul(dir(pdir),0.9*(LuE+B.Lf+0.04))):add(Sh,mul(dir(pdir),0.93*(LuE+B.Lf+0.04)));
    const P0=pre.pull?far:near, P1=pre.pull?near:far;
    let hand, pushdir, arc=null, Fmag, horn=null, horns=null;
    if(pre.arc){ arc=arcFrom(P0,P1,pre.arc.R,pre.arc.hint); const phi=lerp(arc.f0,arc.f1,t); hand=add(arc.Pv,mul(dir(phi),arc.R));
      const sgn=Math.sign(arc.f1-arc.f0); pushdir=mul(dir(phi+90),sgn); arc.phi=phi; arc.rotSgn=sgn;
    }else{ hand=add(P0,mul(sub(P1,P0),t)); pushdir=unit(sub(P1,P0)); }
    if(pre.res==='lever'&&arc){ const phm=(arc.f0+arc.f1)/2; const hb=arc.rotSgn>0?-phm:180-phm;
      horn=add(arc.Pv,mul(dir(arc.phi+hb+(p.horn||0)),pre.arc.rp));
      const tg=cross(sub(horn,arc.Pv),V(0,-W*G)); Fmag=-arc.rotSgn*tg/arc.R;
      if(pre.prime){const ph=primeHorns(arc.Pv,arc.phi,phm,arc.f0,arc.f1,pre.arc.rp,p,arc.rotSgn); Fmag=ph.tau/arc.R; horns=ph.horns; horn=ph.main;} }
    else if(pre.res==='prime') Fmag=W*G*primeShape(t,p.prime);
    else Fmag=W*G;
    const F={at:hand,F:mul(pushdir,-Fmag)};
    const E=ik(Sh,hand,LuE,B.Lf+0.04).cw;
    const a={aT,aTh:0,aSh:-90,aFt:0}; const leg=chain(H,{...a,aU:0,aF:0},B);
    const pts={H,Sh,head:add(Sh,mul(td,B.head+0.075)),K:leg.K,A:leg.A,toe:leg.toe,heel:leg.heel,ball:leg.ball,E,hand};
    const joints=[JS.shoulder(pts),JS.elbow(pts)];
    const bb=[H,Sh,pts.head,E,hand,leg.A,leg.toe,near,far]; if(arc) bb.push(arc.Pv); if(horn) bb.push(add(horn,V(.25,.25)),add(horn,V(-.25,-.25)));
    return{pts,force:F,joints,machine:{type:'pushpull',pre,near,far,arc,horn,horns,H,aT,Sh},warn:'',bb,ang:sagAngles(pts),x:t*100,
      loadLabel:Math.round(Math.abs(Fmag)/G)+' kg am Griff',assist:Fmag<0};
  },
  tip(pre){return pre.pull?'Beim Ziehen arbeiten die Schulterstrecker (Latissimus, Teres major, hintere Schulter) und die Ellbogenbeuger. Die Zugrichtung zum Oberkörper entscheidet, wie viel Arbeit die Schulter und wie viel der Ellbogen übernimmt. Im 2D-Modell steckt die Schulter-Adduktion beim Latzug mit in der Schulterstreckung.'
    :'Beim Drücken arbeiten Brust und vordere Schulter an der Schulter sowie der Trizeps am Ellbogen. Läuft der Druckweg höher (Schrägbank, Schulterpresse), verschiebt sich der Hebel. Das 2D-Modell zeigt die Seitenansicht, die horizontale Adduktion der Brust ist darin vereinfacht.';}
};

// ---------- 3b) Prime Extreme Row: Brustbein auf dem Brustpolster, Hebel mit Drehpunkt oben vorn ----------
// Nach Fotos (Beladung auf der mittleren Aufnahme): Der Oberkörper liegt mit dem Brustbein auf dem Brustpolster
// (8 Höhen), die Füße stehen hinten auf der Fußplatte. Der Griff hängt am langen Hebelarm, der oben vorn im
// Gehäuse gelagert ist, und läuft auf einem Kreisbogen von vorn unten nach hinten oben. Das Polster trägt den
// Oberkörper; gerechnet werden Schulter und Ellbogen.
// Griff: eng (neutral, Ellbogen am Körper) = vor allem Schulterstreckung → Latissimus; breit (Obergriff, Ellbogen
// seitlich) = zunehmend horizontale Abduktion und Schulterblatt-Rückzug → Trapezius, Rhomboiden, hintere Schulter.
// Aufteilung des Schultermoments (Schätzung aus der Ellbogenstellung): eng rund 30 %, breit rund 67 % oberer Rücken.
// f0/f1: Ellbogen-Abspreizung am Anfang bzw. Ende des Zugs. Breit wandert der Ellbogen bis nahe 90° zur Seite
// (Oberarm auf Schulterhöhe): Die Bewegung wird zur horizontalen Abduktion mit Schulterblatt-Rückzug.
// Brustpolster: 8 Höhenstufen (Prime: „8 height adjustments for the chest pad“), hier 62–90 cm in 4-cm-Schritten
const XROW_PAD=v=>0.62+0.04*(v-1);
const XROW_GRIP={eng:{f0:15,f1:20,label:'Eng · neutral'},breit:{f0:25,f1:85,label:'Breit · Obergriff'}};
MODELS.xrow={
  params(pre){return[
    {id:'grip',type:'seg',label:'Griff',opts:Object.entries(XROW_GRIP).map(([k,v])=>[k,v.label]),val:'eng'},
    {id:'padH',label:'Höhe des Brustpolsters',min:1,max:8,step:1,val:3,unit:'',fmt:v=>'Stufe '+v+' · '+Math.round(XROW_PAD(v)*100)+' cm',ends:['tief · Oberkörper flacher','hoch · Oberkörper aufrechter']},
    ...primeParams()];},
  xLabel:'Bewegungsweg', ratio:false,
  posLabels:()=>['Arme lang','herangezogen'],
  defaultLoad:()=>20,
  build(t,pre,p,B,W){
    const grip=XROW_GRIP[p.grip]||XROW_GRIP.eng, wide=p.grip==='breit', flare=lerp(grip.f0,grip.f1,t);
    // Niedrige Maschine (nach Foto): Gesäß auf dem schrägen Sitzpolster, Knie rund 90° gebeugt, Schienbeine fast
    // waagerecht nach hinten, Zehen auf dem Boden; Brustbein auf dem Brustpolster
    const H=V(0,0.64), K=add(H,mul(dir(-67),B.Lth)), A=add(K,mul(dir(188),B.Ls));
    const footDir=dir(-112), ball=add(A,mul(footDir,0.115*B.h/1.8)), toe=add(ball,mul(footDir,0.035)), heel=add(A,mul(dir(68),0.05));
    // Oberkörper-Neigung aus der Polsterhöhe: Das Brustbein (12 cm vor der Rumpfachse) liegt auf dem Polster,
    // das Becken bleibt am Sitz. Gesucht ist der Winkel, bei dem die Brust die Polsterhöhe erreicht.
    const padY=XROW_PAD(p.padH??3), dC=B.Lt-0.14, chestY=a=>H.y+dC*Math.sin(a*D2R)-0.12*Math.cos(a*D2R);
    let lo=0, hi=75; for(let k=0;k<40;k++){const m=(lo+hi)/2; if(chestY(m)<padY) lo=m; else hi=m;}
    const aT=(lo+hi)/2, td=dir(aT), dn=dir(aT-90);
    const Sh=add(H,mul(td,B.Lt)), head=add(Sh,mul(dir(aT+8),B.head+0.075));
    // Brustpolster am Brustbein; Sitz für das Gesäß tiefer, im rechten Winkel zum Brustpolster
    const chest=add(add(Sh,mul(td,-0.14)),mul(dn,0.12));
    const seatC=add(add(H,mul(td,-0.13)),mul(dn,0.07));
    const Lf2=B.Lf+0.04, LuE=B.Lu*Math.cos(flare*D2R), reach0=B.Lu*Math.cos(grip.f0*D2R)+Lf2;
    const P0=add(Sh,mul(dir(-68),0.98*reach0));
    // Ende: eng Hand am Bauch; breit Ellbogen seitlich auf Schulterhöhe, Unterarm hängt fast senkrecht darunter
    const P1=wide?add(add(Sh,mul(td,-0.06)),V(0,-0.27)):add(add(Sh,mul(td,-0.30)),mul(dn,0.13));
    const arc=arcFrom(P0,P1,1.05,[1,0.8]);
    const phi=lerp(arc.f0,arc.f1,t), hand=add(arc.Pv,mul(dir(phi),arc.R));
    const sgn=Math.sign(arc.f1-arc.f0)||1, pushdir=mul(dir(phi+90),sgn);
    arc.phi=phi; arc.rotSgn=sgn;
    const ph=primeHorns(arc.Pv,phi,(arc.f0+arc.f1)/2,arc.f0,arc.f1,0.58,p,sgn);
    const Fmag=ph.tau/arc.R;
    const E=ik(Sh,hand,LuE,Lf2).cw;
    // Zugrichtung: Der tangentiale Anteil ist durch die Scheibenlast festgelegt. Den Anteil entlang des Hebels
    // (geht nur in den Drehpunkt) wählt der Körper so, dass Schulter und Ellbogen zusammen möglichst wenig
    // Drehmoment brauchen (bezogen auf ihre Kraft, rund 100 bzw. 60 Nm); begrenzt auf ±60° zur Tangente.
    const Ft=mul(pushdir,-Fmag), rad=unit(sub(hand,arc.Pv));
    const mom=(J,v)=>cross(sub(hand,J),v), cs=100, ce=60;
    const a1=mom(Sh,Ft),b1=mom(Sh,rad),a2=mom(E,Ft),b2=mom(E,rad);
    let fr=-(a1*b1/cs/cs+a2*b2/ce/ce)/(b1*b1/cs/cs+b2*b2/ce/ce||1); fr=clamp(fr,-1.73*Math.abs(Fmag),1.73*Math.abs(Fmag));
    const F={at:hand,F:add(Ft,mul(rad,fr))};
    const pts={H,Sh,head,K,A,toe,heel,ball,E,hand};
    // Anteil oberer Rücken (Trapezius, Rhomboiden, hintere Schulter) wächst mit der Abspreizung (Schätzung)
    const ub=clamp(0.1+0.75*Math.sin(flare*D2R),0,0.9);
    // Ellbogenwinkel räumlich: Oberarm mit seitlichem Anteil Lu·sin(Abspreizung), Unterarm mit dem Rest seiner Länge
    const u2=sub(E,Sh), f2=sub(hand,E), u3=[u2.x,u2.y,B.Lu*Math.sin(flare*D2R)], f3=[f2.x,f2.y,Math.sqrt(Math.max(0,Lf2*Lf2-dot(f2,f2)))];
    const mul3=(a,k)=>a.map(v=>v*k), d3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], n3=a=>Math.sqrt(d3(a,a))||1;
    const elbow3=180-Math.acos(clamp(d3(mul3(u3,-1),f3)/(n3(u3)*n3(f3)),-1,1))*R2D;
    const sh=JS.shoulder(pts);
    // Seitlicher Abstand der Hand zur Schulter (räumlich): Der Zug am Griff will den abgespreizten Arm nach unten und
    // vorn ziehen; hintere Schulter und Trapezius halten dagegen (Moment = seitlicher Abstand × Zugkraft).
    const zh=B.Lu*Math.sin(flare*D2R)+f3[2], lat3=zh*len(F.F);
    const joints=[{...sh,share:1-ub},{...sh,key:'shUB',ext:'uback',share:ub,addT:wide?lat3:0},JS.elbow(pts)];
    const bb=[H,Sh,head,E,hand,A,toe,K,P0,P1,arc.Pv,add(arc.Pv,V(0.3,0.25)),V(H.x-0.75,0)];
    ph.horns.forEach(h=>bb.push(add(h.p,V(.25,.25)),add(h.p,V(-.25,-.25))));
    return{pts,force:F,joints,machine:{type:'xrow',arc,horns:ph.horns,H,Sh,aT,K,A,chest,seatC,padY,toe,Lt:B.Lt,grip:p.grip||'eng',P0,P1},warn:'',bb,
      ang:{...sagAngles(pts),elbowFlex:elbow3},x:t*100,loadLabel:Math.round(len(F.F)/G)+' kg am Griff',assist:Fmag<0};
  },
  tip(){return 'Die Maschine ist niedrig: Der Oberkörper liegt mit dem Brustbein auf dem höhenverstellbaren Brustpolster, das Gesäß sitzt tiefer auf dem Sitz, der im rechten Winkel zum Brustpolster steht, die Knie sind rund 90° gebeugt. Ein höheres Brustpolster stellt den Oberkörper aufrechter: Der Zug kommt dann mehr von vorn als von unten. Damit muss der Rücken weder das eigene Gewicht noch den Zug halten, gearbeitet wird an Schulter und Ellbogen. Der Griff läuft auf einem Kreis um den Drehpunkt oben vorn, von vorn unten nach hinten oben. Die Scheiben auf der mittleren Aufnahme steigen dabei mit an. Ihr Hebel zum Drehpunkt ist in der Mitte des Wegs am größten. Mit engem, neutralem Griff bleiben die Ellbogen am Körper: Die Schulter streckt sich, das trifft vor allem den Latissimus. Mit breitem Obergriff wandern die Ellbogen beim Ziehen bis fast 90° zur Seite, der Oberarm endet auf Schulterhöhe: Die Bewegung wird zum Zurückführen des Oberarms und Zusammenziehen der Schulterblätter, das trifft Trapezius, Rhomboiden und hintere Schulter. In der Seitenansicht wirkt der Oberarm am Ende deshalb sehr kurz, er zeigt zur Seite. Die Aufteilung in der App ist eine Schätzung aus der Ellbogenstellung.';}
};

// ---------- 4) Hip Thrust (frei oder Maschine) ----------
MODELS.hipthrust={
  params(){return[{id:'feet',label:'Fußabstand zur Hüfte',min:22,max:62,step:1,val:36,unit:' cm',ends:['nah · Quads','weit · Beinbeuger']}]},
  xLabel:'Hüftwinkel', ratio:true, posLabels:()=>['unten','oben'], defaultLoad:()=>100,
  build(t,pre,p,B,W){
    const S=V(0,0.47); const th=lerp(-27,5,t)*D2R;
    const H=add(S,mul(V(Math.cos(th),Math.sin(th)),B.Lt));
    const A=V(B.Lt+p.feet/100,0.085);
    const K=ik(H,A,B.Lth,B.Ls).ccw;
    const tdir=unit(sub(S,H)); const ant=cw(tdir);
    const bar=add(H,mul(ant,0.12));
    const head=add(S,mul(tdir,B.head+0.06));
    const hand=add(bar,V(-0.06,0.02)); const E=ik(S,hand,B.Lu,B.Lf).ccw;
    const Fc=V(A.x+0.04,0); const toe=V(A.x+0.13,0.02), heel=V(A.x-0.05,0.02);
    const Wn=W*G; const Ff=Wn*(bar.x-S.x)/(Fc.x-S.x), Fs=Wn-Ff;
    const pts={H,K,A,Sh:S,head,E,hand,toe,heel,ball:Fc};
    return{pts,force:{at:Fc,F:V(0,Ff)},joints:[JS.hip(pts),JS.knee(pts)],
      react:[{at:V(S.x-0.02,S.y-0.06),dir:V(0,1),label:'Bank '+Math.round(Fs/G)+' kg'}],
      loadArrow:{at:bar,kg:W},machine:{type:'hipthrust',bar,machine:pre.machine,H,S},warn:'',bb:[H,K,A,S,head,toe,V(-0.6,0),add(bar,V(0,0.5)),add(bar,V(.25,0))],
      ang:sagAngles(pts),x:hipSigned(H,S,K),footLabel:'Fuß: '+Math.round(Ff/G)+' kg'};
  },
  tip(pre){return 'Die Last liegt auf der Hüfte und wird von Schultern (Bank) und Füßen getragen. Die Kraft am Fuß wirkt senkrecht nach oben, ihr waagerechter Abstand zur Hüfte ist der Gesäß-Hebel. Am härtesten ist es oben, bei voller Hüftstreckung. Dort sind die Hüftstrecker allerdings auch am schwächsten (Anderson et al. 2007): Die relative Belastung steigt oben stark an.'+(pre.machine?' An der Maschine ersetzt ein Hebel mit Hüftpolster die Langhantel. Hier gerechnet als Last auf der Hüfte.':'');}
};

// ---------- 5) Freie Übungen ----------
MODELS.squat={
  params(){return[{id:'bar',label:'Stangenposition',min:0,max:100,step:1,val:0,unit:'',fmt:v=>v<34?'High-Bar':v>66?'Low-Bar':'Mitte',ends:['High-Bar','Low-Bar']},
    {id:'kneefw',label:'Knie nach vorn',min:20,max:50,step:1,val:35,unit:'',fmt:v=>v<28?'wenig':v>42?'viel':'mittel',ends:['wenig · Hüfte','viel · Knie']}]},
  xLabel:'Kniebeugung', ratio:true, posLabels:()=>['stehend','tief'], defaultLoad:()=>100,
  build(t,pre,p,B,W){
    const A=V(0,0.085), xm=0.06; const kap=lerp(4,125,t); const phs=Math.min(48,kap*p.kneefw/100); const pht=kap-phs;
    const K=add(A,mul(V(Math.sin(phs*D2R),Math.cos(phs*D2R)),B.Ls));
    const H=add(K,mul(V(-Math.sin(pht*D2R),Math.cos(pht*D2R)),B.Lth));
    const v=p.bar/100; const Ltb=B.Lt*(0.97-0.11*v), b=0.07+0.03*v;
    const R=Math.hypot(Ltb,b), dl=Math.atan2(b,Ltb); const sArg=(xm-H.x)/R; let warn='';
    if(sArg>0.98) warn='Mit diesen Einstellungen lässt sich die Hantel nicht über dem Mittelfuß halten. Mehr Knie nach vorn oder weniger tief.';
    const psi=dl+Math.asin(clamp(sArg,-1,0.98)); const td=V(Math.sin(psi),Math.cos(psi)); const post=ccw(td);
    const Sh=add(H,mul(td,B.Lt)); const bar=add(add(H,mul(td,Ltb)),mul(post,b)); const head=add(Sh,mul(td,B.head+0.07));
    const hand=add(bar,mul(td,0.01)); const E=ik(Sh,add(hand,mul(post,-0.02)),B.Lu,B.Lf).cw;
    const pts={H,K,A,Sh,head,E,hand,toe:V(0.14,0.02),heel:V(-0.05,0.02),ball:V(xm,0)};
    return{pts,force:{at:V(xm,0),F:V(0,W*G)},joints:[JS.hip(pts),JS.knee(pts)],machine:{type:'squat',bar},warn,
      bb:[H,K,A,Sh,head,add(bar,V(.25,.25)),add(bar,V(-.25,-.25)),V(0.3,0),V(-0.4,0)],ang:sagAngles(pts),x:kap,
      loadDraw:{from:bar,to:add(bar,V(0,-0.4)),label:W+' kg'}};
  },
  tip(){return 'Die Hantel bleibt über dem Mittelfuß, sonst kippst du. Darum verläuft die Kraftlinie senkrecht durch den Mittelfuß. Knie weit vorn: mehr Quadrizeps. Low-Bar und wenig Kniewinkel schieben die Hüfte nach hinten: mehr Gesäß und Rückenstrecker. Gerechnet wird nur die Hantel, ohne Körpergewicht.';}
};
MODELS.curl={
  params(){return[{id:'mode',type:'seg',label:'Widerstand',opts:[['db','Kurzhantel'],['cable','Kabelzug']],val:'db'},
    {id:'arm',label:'Oberarm',min:-35,max:60,step:1,val:0,unit:'°',ends:['hinter Körper','vor Körper (Preacher)']},
    {id:'py',label:'Rollenhöhe (Kabel)',min:0,max:200,step:5,val:20,unit:' cm',ends:['Boden','Kopfhöhe'],only:'cable'},
    {id:'px',label:'Rolle vor/hinter dir (Kabel)',min:-100,max:120,step:5,val:60,unit:' cm',ends:['hinten','vorn'],only:'cable'}]},
  xLabel:'Ellbogenbeugung', ratio:false, posLabels:()=>['gestreckt','gebeugt'], defaultLoad:()=>15,
  build(t,pre,p,B,W){
    const H=V(0,0.98); const a={aT:90,aTh:-88,aSh:-90,aFt:0,aU:-90+p.arm}; const flex=lerp(8,142,t); a.aF=a.aU+flex;
    const P=chain(H,a,B); let F,pulley=null;
    if(p.mode==='cable'){pulley=V(p.px/100,p.py/100+0.05); const d=unit(sub(pulley,P.hand)); F={at:P.hand,F:mul(d,W*G)};}
    else F={at:P.hand,F:V(0,-W*G)};
    const bb=[P.H,P.head,P.A,P.hand,V(-0.7,0),V(0.9,0)]; if(pulley) bb.push(pulley);
    return{pts:P,force:F,joints:[JS.elbow(P)],machine:{type:'curl',mode:p.mode,pulley,arm:p.arm,Sh:P.Sh,E:P.E},warn:'',bb,ang:sagAngles(P),x:flex,
      loadDraw:{from:P.hand,to:add(P.hand,mul(unit(F.F),0.35)),label:W+' kg'}};
  },
  tip(){return 'Die Kurzhantel zieht immer senkrecht nach unten. Am schwersten ist es, wenn der Unterarm waagerecht steht. Mit dem Oberarm vor dem Körper (Preacher) liegt die schwere Stelle früher, in der gedehnten Position. Beim Kabel bestimmt die Rolle die Zugrichtung: Steht die Rolle hinter dir, verschiebt sich die Spitze in die Dehnung (Bayesian Curl).';}
};

const FREE=[
  {id:'free-squat',b:'Frei',s:'Langhantel',nr:'',n:'Kniebeuge',t:'F',m:'squat',p:{},g:'Beinpresse & Kniebeuge'},
  {id:'free-hipthrust',b:'Frei',s:'Langhantel',nr:'',n:'Hip Thrust',t:'F',m:'hipthrust',p:{},g:'Gesäß & Hüfte'},
  {id:'free-curl',b:'Frei',s:'Kurzhantel / Kabel',nr:'',n:'Bizepscurl',t:'F',m:'curl',p:{},g:'Arme'}
];



// ===== Hebel-Labor App v2 =====
const ALL=CATALOG.concat(FREE);
const GROUPS=['Beinpresse & Kniebeuge','Beinstrecker & -beuger','Gesäß & Hüfte','Waden','Brust','Schulter','Rücken ziehen','Arme','Rumpf'];
const $=id=>document.getElementById(id);
const state={unit:'Nm',cmp:'start',ref:null,hidden:new Set(),zoom:{z:1,tx:0,ty:0},id:'gym80-4023',t:0.35,height:180,mass:80,load:null,playing:false,phase:0,brand:'Alle',q:'',mode:'abs',params:{}};
try{const s=JSON.parse(localStorage.getItem('hebel-labor-v2')||'null');if(s&&ALL.find(m=>m.id===s.id)){state.id=s.id;}}catch(e){}
// ---- Einbettung (Jumyō Stark Prinzip): ?machine=<id>&katalog=0&kopf=0 sowie postMessage-Schnittstelle ----
const QS=new URLSearchParams(location.search);
{const id=QS.get('machine'); if(id&&ALL.find(m=>m.id===id&&m.m)) state.id=id;
 if(QS.get('katalog')==='0') document.body.classList.add('nocat');
 if(QS.get('kopf')==='0') document.body.classList.add('embed');}
// Körperdaten aus Jumyō Stark Prinzip (1.0.294): Größe aus den Einstellungen, Gewicht = letzte Messung in Body & Longevity.
// Mit Wert steht statt des Reglers die Quelle; ohne Wert bleibt der Regler zum Einstellen.
{const fix=(id,v,src)=>{if(!(v>0))return; const e=$(id); const v2=clamp(Math.round(v),+e.min,+e.max); e.value=String(v2); e.disabled=true; e.hidden=true;
  const n=document.createElement('div'); n.className='ends src'; n.textContent=src+(v2!==Math.round(v)?' (für das Modell auf '+v2+' begrenzt)':''); e.after(n);};
 const d=QS.get('gewichtDatum'); const dt=d&&/^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('.'):'';
 fix('height',+QS.get('groesse'),'aus Settings → Profil');
 fix('mass',+QS.get('gewicht'),'letzte Messung in Body & Longevity'+(dt?' vom '+dt:''));}
function postParent(msg){try{if(window.parent&&window.parent!==window) window.parent.postMessage({source:'hebel-labor',...msg},'*');}catch(e){}}
window.addEventListener('message',e=>{const d=e.data||{}; if(d.type==='hebel-labor:select'&&d.id){const m=ALL.find(x=>x.id===d.id); if(m&&m.m) select(d.id); else postParent({type:'hebel-labor:unavailable',id:d.id});}
  if(d.type==='hebel-labor:katalog') document.body.classList.toggle('nocat',!d.show);});

const scene=$('scene'), sctx=scene.getContext('2d');
const chart=$('chart'), cctx=chart.getContext('2d');
const mach=()=>ALL.find(m=>m.id===state.id);
const model=()=>MODELS[mach().m];
const B=()=>body(state.height/100,state.mass);
function P(){const m=mach(); if(!state.params[m.id]){state.params[m.id]={};model().params(m.p||{},m).forEach(x=>state.params[m.id][x.id]=x.val);} return state.params[m.id];}
let capShapeFn=null;
function solveAt(t){const m=mach();return model().build(t,m.p||{},P(),B(),state.load,{capShape:capShapeFn});}
const limbs=()=>mach().m==='curl'?1:2;
const capL=(mu,s,b)=>{const c=capacity(mu,s,b);return c==null?null:c*limbs();};
function analyze(s){const b=B();return s.joints.map(j=>{const d=demand(j,s.force);const cap=capL(d.muscle,s,b);return{...j,...d,cap,rel:cap?d.torque/cap*100:null};});}

function buildCapShape(){
  const m=mach(); capShapeFn=null;
  if(m.m!=='single'||(m.p||{}).res!=='cam'){return;}
  const N=30, vals=[]; const pp={...P(),cam:0};
  for(let i=0;i<=N;i++){const s=model().build(i/N,m.p,pp,B(),10,{capShape:()=>0.8}); const d=demand(s.joints[0],s.force); vals.push(capacity(d.muscle,s,B()));}
  if(vals.some(v=>v==null)){capShapeFn=u=>0.55+0.45*Math.exp(-((u-0.5)**2)/(2*0.3*0.3));return;}
  const mx=Math.max(...vals); const nv=vals.map(v=>v/mx);
  capShapeFn=u=>{const x=clamp(u,0,1)*N, i=Math.min(N-1,Math.floor(x)), f=x-i; return nv[i]*(1-f)+nv[i+1]*f;};
}

function stretch(mu,s){
  const A=s.ang||{}; const c=v=>clamp(v,0,1);
  switch(mu){
    case 'glute':return c(((A.hipFlex??0)+15)/125);
    case 'hipflex':return c((40-(A.hipFlex??0))/100);
    case 'quad':return c((A.kneeFlex??0)/130+(A.hipFlex!=null?(90-A.hipFlex)/500:0));
    case 'ham':return c(((A.hipFlex??0)-0.7*(A.kneeFlex??0)+40)/150);
    case 'calf':return c(((A.dorsi??0)+35)/60-((A.kneeFlex??0)>45?0.25:0));
    case 'tibialis':return c((35-(A.dorsi??0))/60);
    case 'biceps':return c((150-(A.elbowFlex??90))/145);
    case 'triceps':return c((A.elbowFlex??90)/145);
    case 'lat':return c(((A.shFlex??0)+30)/200);
    case 'uback':return c((140-(A.elbowFlex??70))/130);
    case 'frontdelt':return c((100-(A.shFlex??0))/140);
    case 'erector':return c(((A.disp??0)+15)/70);
    case 'abs':return c((60-(A.disp??0))/75);
    case 'deltlat':return c((100-(A.disp??0))/100);
    case 'pec':return c((90-(A.disp??0))/110);
    case 'reardelt':return c(((A.disp??0)+20)/110);
    case 'abd':return c((45-(A.disp??0))/45);
    case 'add':return c((A.disp??0)/45);
  }
  return .5;
}
// signed shoulder flexion for stretch estimates
function addShFlex(s){const p=s.pts; if(p&&p.Sh&&p.H&&p.E&&s.view!=='top'&&s.view!=='front'){s.ang=s.ang||{}; s.ang.shFlex=wrap(angOf(sub(p.E,p.Sh))-angOf(sub(p.H,p.Sh)));}}

// ---------- curve sampling ----------
let curve=null;
function sample(){
  const N=80, rows=[];
  for(let i=0;i<=N;i++){const s=solveAt(i/N); addShFlex(s); const an=analyze(s); rows.push({t:i/N,x:s.x,an,ang:s.ang});}
  const series={};
  rows.forEach(r=>r.an.forEach(q=>{const id=q.key+':'+q.muscle; series[id]=series[id]||{joint:q.key,m:q.muscle};}));
  Object.values(series).forEach(se=>{
    se.pts=rows.map(r=>{const q=r.an.find(a=>a.key===se.joint);const on=q&&q.muscle===se.m;return{x:r.x,y:on?q.torque:0,cap:q&&q.muscle===se.m?q.cap:null,rel:on&&q.rel!=null?q.rel:(on?null:0)};});
    se.max=Math.max(...se.pts.map(p=>p.y)); se.hasCap=se.pts.some(p=>p.cap!=null);
    se.capPts=rows.map(r=>({x:r.x,y:capL(se.m,{ang:r.ang},B())}));
  });
  curve={rows,series:Object.values(series).filter(s=>s.max>0.5)};
}
function solveAngles(t){const s=solveAt(t);addShFlex(s);return s.ang;}

// ---------- drawing ----------
let view={sc:1,ox:0,oy:0};
function fit(cv,ctx){const r=cv.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  const w=Math.max(10,Math.round(r.width*dpr)), h=Math.max(10,Math.round(r.height*dpr));
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;} ctx.setTransform(dpr,0,0,dpr,0,0); return{w:r.width,h:r.height};}
const X=p=>view.ox+p.x*view.sc, Y=p=>view.oy-p.y*view.sc;
function line(ctx,a,b,w,col,cap='round'){ctx.beginPath();ctx.moveTo(X(a),Y(a));ctx.lineTo(X(b),Y(b));ctx.lineWidth=w;ctx.strokeStyle=col;ctx.lineCap=cap;ctx.stroke();}
function seg(ctx,a,b,wm,col){const w=Math.max(1,wm*view.sc);
  if(col===COL.machine){tube(ctx,a,b,wm);}
  else if(col===COL.pad){padBlock(ctx,a,b,wm);}
  else if(col===COL.body||col===COL.limb){line(ctx,a,b,w+3,COL.bodyEdge);line(ctx,a,b,w,col);}
  else line(ctx,a,b,w,col);}
function pad(ctx,a,b,wm){seg(ctx,a,b,wm,COL.pad);}
function floor(ctx){const y=Y(V(0,0));ctx.fillStyle='#0b1013';ctx.fillRect(0,y,9999,9999);
  ctx.save();ctx.strokeStyle='#1f282e';ctx.lineWidth=1.2;for(let x=-20;x<3000;x+=11){ctx.beginPath();ctx.moveTo(x,y+12);ctx.lineTo(x+10,y+2);ctx.stroke();}ctx.restore();
  line(ctx,V(-9,0),V(9,0),3,'#3a464f');}
function circ(ctx,p,rm,fill,stroke,lw){if(fill===COL.body&&!stroke){stroke=COL.bodyEdge;lw=3;}ctx.beginPath();ctx.arc(X(p),Y(p),Math.max(0.5,rm*view.sc),0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=lw||2;ctx.strokeStyle=stroke;ctx.stroke();}}
function dashed(ctx,a,b,col,w=1.5,d=[5,5]){ctx.save();ctx.setLineDash(d);line(ctx,a,b,w,col,'butt');ctx.restore();}
function arrow(ctx,from,to,col,wpx){
  const a=V(X(from),Y(from)), b=V(X(to),Y(to)); const L=len(sub(b,a)); if(L<4) return; const d=unit(sub(b,a)); const hl=Math.min(22,L*0.45), hw=hl*0.62;
  const base=sub(b,mul(d,hl));
  const n=ccw(d); const head=()=>{ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(base.x+n.x*hw,base.y+n.y*hw);ctx.lineTo(base.x-n.x*hw,base.y-n.y*hw);ctx.closePath();};
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(base.x+d.x*2,base.y+d.y*2);ctx.lineWidth=wpx+4;ctx.strokeStyle='#0b0f12';ctx.lineCap='butt';ctx.stroke();
  head();ctx.lineWidth=4;ctx.strokeStyle='#0b0f12';ctx.lineJoin='round';ctx.stroke();
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(base.x+d.x*2,base.y+d.y*2);ctx.lineWidth=wpx;ctx.strokeStyle=col;ctx.stroke();
  head();ctx.fillStyle=col;ctx.fill();
}
function lens(ctx,a,b,side,thick,col,glow){
  const m=mul(add(a,b),.5); const c=add(m,mul(side,thick*2));
  ctx.save();ctx.shadowColor=col;ctx.shadowBlur=glow;
  ctx.beginPath();ctx.moveTo(X(a),Y(a));ctx.quadraticCurveTo(X(c),Y(c),X(b),Y(b));
  const c2=add(m,mul(side,thick*0.15));ctx.quadraticCurveTo(X(c2),Y(c2),X(a),Y(a));
  ctx.fillStyle=col;ctx.fill();ctx.restore();
}
function rr(ctx,x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);}
function label(ctx,p,txt,col,dx=8,dy=-8,align='left'){
  ctx.font='600 12px "JetBrains Mono",ui-monospace,monospace';ctx.textAlign=align;ctx.textBaseline='middle';
  const x=X(p)+dx,y=Y(p)+dy; const w=ctx.measureText(txt).width;
  const bx=align==='left'?x-4:align==='right'?x-w-4:x-w/2-4;
  ctx.fillStyle='rgba(14,19,22,.85)';rr(ctx,bx,y-10,w+8,20,6);ctx.fill();
  ctx.fillStyle=col;ctx.fillText(txt,x,y);
}
const COL={bodyEdge:'#55636e',body:'#37434c',limb:'#3e4b55',bone:'#e9f0f3',machine:'#55626d',dark:'#0a0e11',pad:'#090c0f',floor:'#2a353d',force:'#ff6b3d',react:'#4d8dff',plate:'#06080a'};

// ===== Maschinen-Design je Hersteller/Serie =====
const THEMES={
  sygnum:{name:'Gym80 Sygnum',frame:'#b8913f',hi:'#f6dc94',lo:'#5e4618',round:true,accent:'#e2bb5e',cam:'#16181a',shroud:'#111315',stripe:'#e2bb5e'},
  purekraft:{name:'Gym80 Pure Kraft',frame:'#5a2621',hi:'#a65a4e',lo:'#1c0907',round:false,accent:'#e2bb5e',cam:'#16181a',shroud:'#111315',stripe:'#e2bb5e'},
  prime:{name:'Prime',frame:'#50575d',hi:'#a3abb2',lo:'#1d2124',round:false,accent:'#8be22b',cam:'#8be22b',shroud:'#0e1011',stripe:'#8be22b',perf:true},
  free:{name:'Frei',frame:'#5b6771',hi:'#b4bec5',lo:'#232b31',round:true,accent:'#c7d0d6',cam:'#2a3238',shroud:'#121618',stripe:'#c7d0d6'}
};
let TH=THEMES.sygnum, REC=null;
function themeOf(m){if(m.b==='Prime')return THEMES.prime;if(m.b==='Gym80')return /Pure Kraft/.test(m.s)?THEMES.purekraft:THEMES.sygnum;return THEMES.free;}
const STEEL='#aab3ba', STEELD='#5d666d', RUBBER='#0b0c0d';
function tube(ctx,a,b,wm,t=TH){
  if(REC){REC.push(a,b);}
  const w=Math.max(2,wm*view.sc); const d=unit(V(X(b)-X(a),Y(b)-Y(a))); const n=V(-d.y,d.x); const L=n.y<0?n:V(-n.x,-n.y); // light from top
  const cap=t.round?'round':'butt';
  line(ctx,a,b,w+3,t.lo,cap); line(ctx,a,b,w,t.frame,cap);
  ctx.save(); const off=w*(t.round?0.2:0.3);
  ctx.beginPath();ctx.moveTo(X(a)+L.x*off,Y(a)+L.y*off);ctx.lineTo(X(b)+L.x*off,Y(b)+L.y*off);
  ctx.lineWidth=Math.max(1,w*(t.round?0.28:0.16));ctx.strokeStyle=t.hi;ctx.globalAlpha=t.round?0.75:0.55;ctx.lineCap=cap;ctx.stroke();ctx.restore();
  [a,b].forEach(p=>{if(p.y<0.035&&p.y>-0.01) foot(ctx,p.x,t);});
}
function foot(ctx,x,t=TH){const w=0.065*view.sc,h=Math.max(2,0.014*view.sc);ctx.fillStyle=RUBBER;rr(ctx,X(V(x,0))-w/2,Y(V(0,0))-h,w,h,2);ctx.fill();ctx.fillStyle=t.lo;ctx.fillRect(X(V(x,0))-w/2+2,Y(V(0,0))-h-2,w-4,2);}
function padBlock(ctx,a,b,wm){
  if(REC){REC.push(a,b);}
  const w=Math.max(4,wm*view.sc); line(ctx,a,b,w+4,'#000');
  line(ctx,a,b,w,'#1e2124'); 
  const d=unit(V(X(b)-X(a),Y(b)-Y(a))); const n=V(-d.y,d.x); const L=n.y<0?n:V(-n.x,-n.y);
  ctx.save();ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(X(a)+L.x*w*0.22,Y(a)+L.y*w*0.22);ctx.lineTo(X(b)+L.x*w*0.22,Y(b)+L.y*w*0.22);ctx.lineWidth=w*0.32;ctx.strokeStyle='#2c3135';ctx.stroke();
  ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(X(a)-L.x*w*0.28,Y(a)-L.y*w*0.28);ctx.lineTo(X(b)-L.x*w*0.28,Y(b)-L.y*w*0.28);ctx.lineWidth=1;ctx.strokeStyle='rgba(255,255,255,.16)';ctx.stroke();
  if(TH===THEMES.sygnum||TH===THEMES.purekraft){ // gesteppte Polster
    const Lm=len(sub(b,a)); const k=Math.floor(Lm/0.07); ctx.setLineDash([]);ctx.strokeStyle='rgba(255,255,255,.07)';ctx.lineWidth=1;
    for(let i=1;i<k;i++){const p=add(a,mul(sub(b,a),i/k));ctx.beginPath();ctx.moveTo(X(p)+n.x*w*0.4,Y(p)+n.y*w*0.4);ctx.lineTo(X(p)-n.x*w*0.4,Y(p)-n.y*w*0.4);ctx.stroke();}}
  ctx.restore();
  // Polsterträger
  const bk=V(-L.x,-L.y); ctx.beginPath();ctx.moveTo(X(a)+bk.x*(w/2+2),Y(a)+bk.y*(w/2+2));ctx.lineTo(X(b)+bk.x*(w/2+2),Y(b)+bk.y*(w/2+2));ctx.lineWidth=2.5;ctx.strokeStyle=TH.lo;ctx.stroke();
}
function roller(ctx,p,r=0.055){circ(ctx,p,r,'#1e2124','#000',3);circ(ctx,p,r*0.62,null,'#2f3438',2);circ(ctx,p,r*0.22,STEEL,'#3a3f43',1.5);}
function pivot(ctx,p,r=0.055){circ(ctx,p,r+0.012,TH.lo);circ(ctx,p,r,TH.frame,TH.hi,1.5);circ(ctx,p,r*0.45,STEEL,STEELD,1.5);circ(ctx,p,r*0.15,'#2a2f33');}
function pin(ctx,p){circ(ctx,p,0.022,TH.accent,'#000',2);circ(ctx,add(p,V(-0.006,0.006)),0.007,'rgba(255,255,255,.6)');}
function plates(ctx,p,n=2){
  if(REC){REC.push(add(p,V(.24,.24)),add(p,V(-.24,-.24)));}
  circ(ctx,p,0.228,'#000'); circ(ctx,p,0.222,'#101214'); 
  ctx.save();ctx.beginPath();ctx.arc(X(p),Y(p),0.205*view.sc,0,Math.PI*2);ctx.lineWidth=Math.max(2,0.03*view.sc);ctx.strokeStyle='#1d2124';ctx.stroke();ctx.restore();
  circ(ctx,p,0.15,null,'#24282c',2);
  for(let k=0;k<3;k++){const a=k*2*Math.PI/3+0.5; const q=add(p,V(Math.cos(a)*0.11,Math.sin(a)*0.11)); ctx.beginPath();ctx.ellipse(X(q),Y(q),0.035*view.sc,0.016*view.sc,-a,0,Math.PI*2);ctx.fillStyle='#050607';ctx.fill();}
  circ(ctx,p,0.058,'#2a2f33'); circ(ctx,p,0.042,STEEL,STEELD,2); circ(ctx,p,0.016,'#3a4045');
}
function stackTower(ctx,x,top,opt={}){
  const t=TH, w=0.26, x0=x-w/2, x1=x+w/2;
  tube(ctx,V(x0,0),V(x0,top+0.12),0.045); tube(ctx,V(x1,0),V(x1,top+0.12),0.045); tube(ctx,V(x0,top+0.12),V(x1,top+0.12),0.05);
  tube(ctx,V(x0-0.08,0.02),V(x1+0.08,0.02),0.04);
  // Verkleidung
  const sy=top-0.02, sh=top-0.1; ctx.fillStyle=t.shroud;rr(ctx,X(V(x0+0.03,sy)),Y(V(0,sy)),(w-0.06)*view.sc,sh*view.sc*0.62,6);ctx.fill();ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.stroke();
  if(t.perf){ctx.fillStyle='rgba(255,255,255,.07)';for(let yy=sy-0.04;yy>sy-sh*0.62+0.03;yy-=0.035)for(let xx=x0+0.06;xx<x1-0.04;xx+=0.035){ctx.beginPath();ctx.arc(X(V(xx,0)),Y(V(0,yy)),Math.max(1,0.008*view.sc),0,Math.PI*2);ctx.fill();}}
  ctx.fillStyle=t.stripe; ctx.fillRect(X(V(x0+0.03,0)),Y(V(0,sy-0.05)),Math.max(2,0.012*view.sc),0.16*view.sc);
  // sichtbarer Gewichtsblock
  const by=0.1, bh=sh*0.36; const pinIdx=opt.pin??6;
  tube(ctx,V(x-0.05,by),V(x-0.05,sy),0.012,{...t,frame:STEEL,hi:'#fff',lo:STEELD,round:true}); tube(ctx,V(x+0.05,by),V(x+0.05,sy),0.012,{...t,frame:STEEL,hi:'#fff',lo:STEELD,round:true});
  const lift=opt.lift||0;
  for(let i=0;i<12;i++){const yy=by+i*bh/12+(i>=12-pinIdx?lift:0); ctx.fillStyle=i%2?'#1b1e21':'#222629';rr(ctx,X(V(x-0.09,yy+bh/12)),Y(V(0,yy+bh/12)),0.18*view.sc,Math.max(2,bh/12*view.sc-1),2);ctx.fill();
    if(i===12-pinIdx){pin(ctx,V(x+0.1,yy+bh/24));}}
  tube(ctx,V(x,by+bh+lift),V(x,sy-0.02),0.008,{...t,frame:STEEL,hi:'#fff',lo:STEELD,round:true});
  return V(x,top+0.08);
}
function pulley(ctx,p,r=0.045){circ(ctx,p,r,'#141618','#000',2);circ(ctx,p,r*0.7,null,TH===THEMES.prime?TH.accent:'#3a3f43',2);circ(ctx,p,r*0.25,STEEL);}
function cable(ctx,pts){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(X(p),Y(p)):ctx.moveTo(X(p),Y(p)));ctx.lineWidth=2.2;ctx.strokeStyle='#cfd6db';ctx.lineJoin='round';ctx.stroke();}
function handle(ctx,p,dirv){const d=unit(dirv||V(0,1)); line(ctx,sub(p,mul(d,0.05)),add(p,mul(d,0.05)),Math.max(4,0.03*view.sc),'#0d0f10');
  circ(ctx,add(p,mul(d,0.055)),0.018,TH.accent,'#000',1.5);}
function badge(ctx,p,ang){ // neutrale Serienplakette in Akzentfarbe
  ctx.save();ctx.translate(X(p),Y(p));ctx.rotate(-ang*D2R);const s=Math.max(8,0.06*view.sc);
  ctx.beginPath();ctx.moveTo(0,-s*0.55);ctx.lineTo(s*0.5,0);ctx.lineTo(0,s*0.55);ctx.lineTo(-s*0.5,0);ctx.closePath();ctx.fillStyle=TH.accent;ctx.globalAlpha=0.85;ctx.fill();ctx.restore();}
function gripPlate(ctx,a,b,wm){const w=Math.max(4,wm*view.sc); line(ctx,a,b,w+3,'#000','butt'); line(ctx,a,b,w,TH.frame,'butt');
  ctx.save();ctx.setLineDash([2,3]);line(ctx,a,b,w*0.45,'rgba(0,0,0,.55)','butt');ctx.restore();}
function camShape(ctx,c,r,rot){ctx.save();ctx.beginPath();for(let k=0;k<=40;k++){const a=k/40*Math.PI*2;const rr2=r*(0.7+0.3*(0.5+0.5*Math.sin(a+rot)));const q=add(c,V(Math.cos(a)*rr2,Math.sin(a)*rr2));k?ctx.lineTo(X(q),Y(q)):ctx.moveTo(X(q),Y(q));}
  ctx.closePath();ctx.fillStyle=TH===THEMES.prime?'rgba(139,226,43,.55)':'rgba(20,22,24,.85)';ctx.fill();ctx.strokeStyle=TH===THEMES.prime?TH.accent:TH.frame;ctx.lineWidth=2.5;ctx.stroke();ctx.restore();}
function leverShow(ctx,Pv,horn){dashed(ctx,horn,V(horn.x,Pv.y),'rgba(255,107,61,.6)');line(ctx,Pv,V(horn.x,Pv.y),3,'rgba(255,107,61,.9)');}
function plateHorn(ctx,from,horn){tube(ctx,from,horn,0.045); const d=unit(sub(horn,from)); plates(ctx,horn); }

// ===== modellspezifische Darstellung: Beinpressen, Hackenschmidt, Pendel =====
function armTheme(){ if(TH===THEMES.prime) return {...TH,frame:'#d3d7da',hi:'#ffffff',lo:'#6f767b'}; if(TH===THEMES.purekraft) return {...TH,frame:'#1b1b1e',hi:'#5d5d63',lo:'#000'}; return TH; }
function stub(ctx,p,r=0.03){circ(ctx,p,r+0.008,'#000');circ(ctx,p,r,STEEL,STEELD,2);circ(ctx,p,r*0.4,'#2a2f33');}
function seatUnit(ctx,H,aT,b,opt={}){
  const td=dir(aT), post=dir(aT+90);
  const bk0=add(add(H,mul(post,0.2)),mul(td,0.0)), bk1=add(add(H,mul(post,0.2)),mul(td,b.Lt+0.06));
  tube(ctx,bk0,bk1,0.05);
  if(opt.pedestal){ // geschwungener Sockel wie Gym80
    const p0=add(H,V(-0.02,-0.16)); const fx=H.x-0.05; tube(ctx,p0,V(fx-0.12,0.22),0.07); tube(ctx,V(fx-0.12,0.22),V(fx-0.28,0.03),0.07);
    tube(ctx,V(fx-0.45,0.03),V(fx+0.12,0.03),0.06); tube(ctx,add(H,V(0.2,-0.14)),V(fx+0.1,0.03),0.05); pin(ctx,V(fx-0.12,0.3));
  }else{ tube(ctx,add(H,V(0.02,-0.18)),V(H.x+0.02,0),0.065); tube(ctx,add(H,V(0.3,-0.15)),V(H.x+0.33,0),0.05); }
  tube(ctx,add(H,V(-0.12,-0.15)),add(H,V(0.3,-0.12)),0.045);
  tube(ctx,add(bk0,mul(td,0.15)),add(H,V(0.0,-0.15)),0.04);
  padBlock(ctx,add(add(H,mul(post,0.11)),mul(td,-0.05)),add(add(H,mul(post,0.11)),mul(td,b.Lt+0.1)),0.09);
  padBlock(ctx,add(H,V(-0.13,-0.12)),add(H,V(0.27,-0.08)),0.085);
  // Haltegriff am Sitz
  tube(ctx,add(H,V(0.12,-0.14)),add(H,V(0.2,0.0)),0.025,{...TH,frame:'#141618',hi:'#444',lo:'#000'}); circ(ctx,add(H,V(0.2,0.0)),0.02,TH.accent,'#000',1.5);
}
function footPlate(ctx,Pc,pl,fdir,half=[0.3,0.3],perf){
  const a=add(add(Pc,mul(pl,half[0])),mul(fdir,-0.03)), b2=add(add(Pc,mul(pl,-half[1])),mul(fdir,-0.03));
  const w=Math.max(5,0.05*view.sc); line(ctx,a,b2,w+4,'#000','butt'); line(ctx,a,b2,w,perf?'#2a2e31':'#17191b','butt');
  ctx.save();ctx.setLineDash(perf?[1.5,3]:[2,4]);line(ctx,add(a,mul(fdir,-0.012)),add(b2,mul(fdir,-0.012)),w*0.35,perf?'rgba(255,255,255,.18)':'rgba(255,255,255,.1)','butt');ctx.restore();
  const back=mul(fdir,-0.075); tube(ctx,add(a,back),add(b2,back),0.035);
}
function platesK(ctx,p,k){circ(ctx,p,0.228*k,'#000');circ(ctx,p,0.222*k,'#101214');
  ctx.save();ctx.beginPath();ctx.arc(X(p),Y(p),0.205*k*view.sc,0,Math.PI*2);ctx.lineWidth=Math.max(2,0.03*k*view.sc);ctx.strokeStyle='#1d2124';ctx.stroke();ctx.restore();
  circ(ctx,p,0.15*k,null,'#24282c',2); circ(ctx,p,0.058,'#2a2f33'); circ(ctx,p,0.042,STEEL,STEELD,2); circ(ctx,p,0.016,'#3a4045');}
function torqueArm(ctx,Pv,horns,AT){
  const M=horns.find(h=>h.k==='M').p; const jn=add(Pv,mul(sub(M,Pv),0.55));
  horns.forEach(h=>{ if(h.k==='M') tube(ctx,Pv,h.p,0.055,AT); else {tube(ctx,jn,h.p,0.045,AT);} });
  horns.forEach(h=>{ if(h.on){ if(REC){REC.push(add(h.p,V(.24,.24)),add(h.p,V(-.24,-.24)));} const k=0.55+0.45*Math.min(1,h.w/25); platesK(ctx,h.p,k); if(h.w>25) circ(ctx,h.p,0.228*k+0.012,null,'#3a4045',2); leverShow(ctx,Pv,h.p);} else stub(ctx,h.p,0.032); });
  horns.forEach(h=>{ const nm={B:'ANFANG',M:'MITTE',E:'ENDE'}[h.k]; const q=add(h.p,mul(unit(sub(h.p,Pv)),h.on?0.3:0.09));
    if(h.on){const t=Math.round(h.tau); label(ctx,q,`${nm} ${h.w} kg · ${t>=0?'+':'−'}${fT(Math.abs(h.tau))}`,t>=0?TH.accent:COL.react,0,0,'center');}
    else{ctx.font='700 11px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#8b9ba5';ctx.fillText(nm,X(q),Y(q));} });
}
function drawSled(ctx,s,b){
  const m=s.machine, {fdir,Fc,H,aT}=m; const pl=cw(fdir), td=dir(aT), post=dir(aT+90); const AT=armTheme();
  const Pc=m.Pc||add(Fc,mul(pl,dot(sub(H,Fc),pl))); // Plattformmitte (fest an der Maschine bzw. am Hebel)
  const L=b.Lth+b.Ls;
  if(m.fixHip){
    seatUnit(ctx,H,aT,b,{pedestal:m.design==='g80-45'});
    const mvd=mul(fdir,-1); // Richtung, in die die Plattform beim Drücken fährt
    if(m.arc){
      const Pv=m.arc.Pv;
      if(m.design==='prime-lp'||Pv.y>H.y){ // Portal mit Drehpunkt oben
        const x0=Pv.x-0.28,x1=Pv.x+0.25; tube(ctx,V(x0,0),V(x0,Pv.y+0.12),0.07); tube(ctx,V(x1,0),V(x1,Pv.y+0.12),0.07); tube(ctx,V(x0-0.05,Pv.y+0.12),V(x1+0.05,Pv.y+0.12),0.075);
        tube(ctx,V(Math.min(H.x-0.4,x0)-0.05,0.03),V(x1+0.15,0.03),0.06); tube(ctx,V(x0,0.55),V(x1,0.55),0.05);
        [0.25,0.42].forEach(yy=>stub(ctx,V(x1+0.0,yy+0.3)));
      }else{ tube(ctx,V(Pv.x,0),Pv,0.08); tube(ctx,V(Pv.x-0.35,0.03),V(Pv.x+0.4,0.03),0.06); tube(ctx,add(Pv,V(0,-0.3)),V(Pv.x+0.32,0.03),0.045); tube(ctx,V(H.x-0.3,0.03),V(Pv.x,0.03),0.06);}
      const att=add(Pc,mul(fdir,-0.1)); tube(ctx,Pv,att,0.075,AT);
      if(m.horns) torqueArm(ctx,Pv,m.horns,AT); else if(m.horn){tube(ctx,Pv,m.horn,0.05,AT); plates(ctx,m.horn); leverShow(ctx,Pv,m.horn);}
      footPlate(ctx,Pc,pl,fdir,[0.32,0.26],TH.perf); pivot(ctx,Pv,0.07);
      if(TH===THEMES.prime) pin(ctx,add(Pv,V(0,-0.16)));
      return;
    }
    // Lineare Beinpresse: feste Schiene unter dem Schlitten
    const R0=add(H,mul(pl,-0.4)); let k0=Math.abs(mvd.y)>1e-3?(0.06-R0.y)/mvd.y:-0.6; k0=Math.max(-0.9,Math.min(-0.2,k0));
    const rb=add(R0,mul(mvd,k0)), rt=add(R0,mul(mvd,m.Dmax+0.95));
    tube(ctx,rb,rt,0.085);
    if(m.design==='g80-45'){
      tube(ctx,rt,V(rt.x,0),0.085); // hinterer Pfosten (A-Rahmen)
      const cb=add(rb,mul(sub(rt,rb),0.42)); tube(ctx,cb,V(rt.x,cb.y),0.07); tube(ctx,add(rb,mul(sub(rt,rb),0.42)),V(cb.x,0),0.06);
      tube(ctx,V(H.x-0.4,0.03),V(rt.x+0.12,0.03),0.07);
      stub(ctx,V(rt.x+0.07,0.28)); stub(ctx,V(rt.x+0.07,0.5)); plates(ctx,V(rt.x+0.07,0.28));
      circ(ctx,rt,0.05,TH.lo); badge(ctx,add(cb,V((rt.x-cb.x)*0.5,0.07)),0);
    }else{
      tube(ctx,rt,V(rt.x,0),0.07); tube(ctx,V(H.x-0.4,0.03),V(rt.x+0.12,0.03),0.065);
      const cb=add(rb,mul(sub(rt,rb),0.5)); tube(ctx,cb,V(cb.x,0),0.06);
    }
    // Schlitten
    const s0=add(add(Pc,mul(mvd,0.05)),mul(pl,-0.24)), s1=add(s0,mul(mvd,0.62));
    tube(ctx,s0,s1,0.09,AT); [s0,s1].forEach(p=>roller(ctx,add(p,mul(pl,-0.1)),0.032));
    tube(ctx,add(Pc,mul(pl,0.28)),s1,0.04,AT);
    if(m.res==='grav'){const hp=add(add(s1,mul(pl,0.16)),mul(mvd,0.02)); tube(ctx,add(s1,mul(mvd,-0.05)),hp,0.05,AT); plates(ctx,hp);}
    else{const top=stackTower(ctx,rt.x+0.4,1.2,{lift:0.05}); pulley(ctx,top); pulley(ctx,V(rt.x+0.05,s1.y)); cable(ctx,[s1,V(rt.x+0.05,s1.y),top]);}
    // Sicherheitsgriff
    const hg=add(add(Pc,mul(pl,-0.3)),mul(mvd,0.08)); tube(ctx,add(hg,mul(mvd,0.1)),hg,0.025,{...TH,frame:'#141618',hi:'#444',lo:'#000'}); circ(ctx,hg,0.02,TH.accent,'#000',1.5);
    footPlate(ctx,Pc,pl,fdir,[0.34,0.26],TH.perf);
    return;
  }
  // ---- stehend: Hackenschmidt, Pendel, Belt Squat ----
  const plS=dir(m.kind==='belt'?0:18), upS=ccw(plS); const PcS=add(m.plateS||Fc,mul(plS,0.05)); const bx=(m.plateS||Fc).x; const ps=add(PcS,mul(upS,-0.08));
  const footPlateS=()=>footPlate(ctx,PcS,plS,upS,[0.3,0.3],TH.perf);
  if(m.kind==='belt'){
    tube(ctx,V(bx-0.6,0.03),V(bx+0.7,0.03),0.07); tube(ctx,V(bx+0.6,0),V(bx+0.6,1.15),0.07); tube(ctx,V(bx+0.45,1.1),V(bx+0.75,1.1),0.05);
    handle(ctx,V(bx+0.42,1.1),V(1,0)); const lp=V(bx-0.45,0.25); tube(ctx,V(lp.x,0.03),lp,0.05); tube(ctx,lp,V(bx+0.6,0.4),0.06,AT); pivot(ctx,lp,0.045);
    line(ctx,m.H,add(m.H,V(0,-0.3)),4,'#2a2f33'); circ(ctx,add(m.H,V(0,-0.3)),0.02,STEEL); plates(ctx,V(bx+0.6,0.4));
    footPlateS(); return;
  }
  // Rücken- und Schulterpolster
  padBlock(ctx,add(add(H,mul(post,0.13)),mul(td,-0.1)),add(add(m.Sh,mul(post,0.13)),mul(td,0.08)),0.09);
  const shp=add(add(m.Sh,mul(dir(aT-90),0.035)),mul(td,0.06)); roller(ctx,shp,0.06);
  const bracket=add(add(m.Sh,mul(post,0.24)),mul(td,0.12));
  if(m.arc&&m.arc.pivotRel===undefined&&m.design&&m.design.includes('pend')||m.design&&m.design.includes('pend')){
    const Pv=m.arc.Pv; const ph=m.arc.phi;
    // Turm mit Drehpunkt vorn oben
    const tx=Pv.x; tube(ctx,V(tx,0),add(Pv,V(0,0.1)),0.1); tube(ctx,V(tx-0.15,0),V(tx-0.15,Pv.y-0.35),0.06);
    tube(ctx,V(Math.min(Fc.x,H.x)-0.55,0.03),V(tx+0.45,0.03),0.075); tube(ctx,add(Pv,V(0,-0.55)),V(tx+0.4,0.03),0.055);
    [0.35,0.6,0.85].forEach(yy=>stub(ctx,V(tx+0.08,yy)));
    // Fußplattform am Rahmen
    tube(ctx,ps,V(ps.x,0.03),0.06); tube(ctx,add(ps,mul(plS,0.25)),V(tx-0.15,0.35),0.05);
    // Pendelarm über die Schulterauflage hinaus bis zum Scheibenhorn
    const aDir=dir(ph+(m.arc.armOff||0)); const end=m.horn||add(Pv,mul(aDir,1.6));
    tube(ctx,Pv,end,0.085,AT);
    const top=add(Pv,mul(aDir,dot(sub(shp,Pv),aDir))); // Punkt am Arm über der Schulter
    tube(ctx,top,shp,0.045,AT); tube(ctx,add(top,mul(aDir,0.15)),bracket,0.045,AT); tube(ctx,bracket,add(add(H,mul(post,0.22)),mul(td,0.1)),0.05,AT);
    if(m.design==='prime-pend'){const cw2=add(Pv,mul(dir(ph+(m.arc.armOff||0)+180+25),0.5)); tube(ctx,Pv,cw2,0.06,AT); stub(ctx,cw2,0.035);}
    if(m.horn){plates(ctx,m.horn); leverShow(ctx,Pv,m.horn);}
    pivot(ctx,Pv,0.075);
    handle(ctx,add(add(m.Sh,mul(dir(aT-90),0.18)),mul(td,0.02)),td);
    footPlateS(); return;
  }
  if(m.arc){ // Hebel-Kniebeuge
    const Pv=m.arc.Pv; tube(ctx,V(Pv.x,0),Pv,0.08); tube(ctx,V(Math.min(Pv.x,Fc.x)-0.3,0.03),V(Math.max(Pv.x,Fc.x)+0.4,0.03),0.065);
    tube(ctx,ps,V(ps.x,0.03),0.06); tube(ctx,Pv,bracket,0.075,AT); tube(ctx,bracket,shp,0.04,AT);
    if(m.horn){tube(ctx,Pv,m.horn,0.05,AT);plates(ctx,m.horn);leverShow(ctx,Pv,m.horn);} pivot(ctx,Pv,0.07);
    handle(ctx,add(add(m.Sh,mul(dir(aT-90),0.18)),mul(td,0.02)),td);
    footPlateS(); return;
  }
  // Hackenschmidt: feste Schiene hinter dem Rücken
  const g=fdir; const R0=add(m.railS||Pc,mul(pl,-0.45)); let k0=Math.abs(g.y)>1e-3?(0.06-R0.y)/g.y:-0.5; k0=Math.min(1.5,Math.max(-0.8,k0));
  const rb=add(R0,mul(g,k0)), rt=add(R0,mul(g,m.Dmax+0.75));
  tube(ctx,rb,rt,0.085); tube(ctx,rt,V(rt.x,0),0.075); const mid=add(rb,mul(sub(rt,rb),0.45)); tube(ctx,mid,V(mid.x,0),0.06); tube(ctx,mid,V(rt.x,mid.y),0.05);
  tube(ctx,V(Math.min(rt.x,rb.x)-0.15,0.03),V(Math.max(rb.x,bx)+0.45,0.03),0.07);
  tube(ctx,ps,V(ps.x,0.03),0.06); tube(ctx,add(ps,mul(plS,0.25)),V(ps.x+0.3,0.03),0.045);
  const c0=add(add(H,mul(post,0.3)),mul(td,-0.12)), c1=add(c0,mul(g,0.85)); tube(ctx,c0,c1,0.08,AT); [c0,c1].forEach(p=>roller(ctx,add(p,mul(post,0.05)),0.03));
  tube(ctx,bracket,shp,0.04,AT);
  const hp=add(add(c1,mul(post,0.2)),mul(g,-0.1)); tube(ctx,add(c1,mul(g,-0.1)),hp,0.05,AT); plates(ctx,hp);
  stub(ctx,V(rt.x+0.07,0.3)); badge(ctx,add(mid,mul(pl,0.0)),0);
  handle(ctx,add(add(m.Sh,mul(dir(aT-90),0.18)),mul(td,0.02)),td);
  footPlateS();
}

function drawMachine(ctx,s,W){
  const m=s.machine, b=B(); TH=themeOf(mach());
  if(s.view!=='top') floor(ctx);
  if(m.type==='sled'){ drawSled(ctx,s,b); }
  if(m.type==='single'&&s.view==='side'){
    const j=m.joint, sp=s.pts;
    const minX=Math.min(...s.bb.map(p=>p.x)); const towerX=minX-0.2;
    if(m.step){const x0=m.step.x-0.14,h=m.step.y; ctx.fillStyle=TH.frame;rr(ctx,X(V(x0,h)),Y(V(0,h)),0.44*view.sc,h*view.sc,4);ctx.fill();ctx.strokeStyle=TH.lo;ctx.lineWidth=3;ctx.stroke();
      gripPlate(ctx,V(x0+0.02,h+0.01),V(x0+0.3,h+0.01),0.025); tube(ctx,V(x0-0.05,0.03),V(x0+0.5,0.03),0.05);}
    // Grundrahmen + Sitzträger
    if(sp.H&&!m.step&&sp.H.y<0.8){tube(ctx,add(sp.H,V(0.05,-0.16)),V(sp.H.x+0.05,0),0.065); pin(ctx,add(sp.H,V(0.11,-0.3)));
      tube(ctx,V(towerX,0.03),V(sp.H.x+0.45,0.03),0.06); tube(ctx,add(sp.H,V(0.05,-0.16)),V(towerX+0.13,0.55),0.045);}
    if(sp.H&&sp.H.y>=0.8&&!m.step){const px=sp.H.x+0.18; tube(ctx,V(px,0),V(px,sp.H.y+0.35),0.065); tube(ctx,V(px-0.4,0.03),V(px+0.35,0.03),0.06); tube(ctx,V(px,sp.H.y+0.3),add(sp.Sh,mul(dir(-90),0.05)),0.04);}
    (m.pads||[]).forEach(([a,b2])=>padBlock(ctx,a,b2,0.085));
    if(m.padPt){
      const fd=unit(s.force.F); const rp=sub(m.padPt,mul(fd,0.06));
      if(m.res==='lever'&&m.horns) torqueArm(ctx,j.at,m.horns,armTheme()); else if(m.res==='lever'&&m.horn){plateHorn(ctx,j.at,m.horn); leverShow(ctx,j.at,m.horn);}
      else if(m.camR!=null){
        const top=stackTower(ctx,towerX,1.2,{lift:0.03+0.05*(m.camR||0)});
        const r=Math.max(0.04,m.camR); const ang=angOf(sub(j.seg[1],j.seg[0]));
        camShape(ctx,j.at,r*1.15,ang*D2R); const tp=add(j.at,V(0,-r)); line(ctx,j.at,tp,3,'rgba(255,107,61,.95)');
        const p1=V(towerX+0.06,tp.y); pulley(ctx,p1,0.03); cable(ctx,[tp,p1,V(p1.x,top.y-0.02)]); pulley(ctx,top);
      }
      tube(ctx,j.at,rp,0.04); roller(ctx,rp,0.06); pivot(ctx,j.at,0.045);
    }
    if(m.loadAt){roller(ctx,m.loadAt,0.065); const lx=m.loadAt.x+0.25; tube(ctx,V(lx,0),V(lx,m.loadAt.y+0.1),0.07); tube(ctx,V(lx,m.loadAt.y+0.06),m.loadAt,0.05); plates(ctx,V(lx+0.05,0.3));}
    if(sp.Sh&&!m.step) badge(ctx,add(sp.Sh,mul(dir(angOf(sub(sp.Sh,sp.H))+90),0.17)),angOf(sub(sp.Sh,sp.H))-90);
  }
  if(m.type==='pushpull'){
    const {H,aT,Sh}=m; const td=dir(aT), post=dir(aT+90), ant=dir(aT-90);
    const maxX=Math.max(...s.bb.map(p=>p.x));
    tube(ctx,add(H,V(0.06,-0.16)),V(H.x+0.06,0),0.065); pin(ctx,add(H,V(0.12,-0.32)));
    tube(ctx,V(H.x-0.45,0.03),V(maxX+0.25,0.03),0.06);
    const bk0=add(add(H,mul(post,0.2)),mul(td,0.0)), bk1=add(add(Sh,mul(post,0.2)),mul(td,0.12));
    if(!(m.pre.pull&&aT<88)){tube(ctx,bk0,bk1,0.05); tube(ctx,bk0,V(bk0.x,0),0.05);}
    padBlock(ctx,add(H,V(-0.12,-0.12)),add(H,V(0.28,-0.12)),0.08);
    if(m.pre.pull&&aT<88) padBlock(ctx,add(add(H,mul(ant,0.16)),mul(td,0.2)),add(add(Sh,mul(ant,0.16)),mul(td,-0.05)),0.085);
    else padBlock(ctx,add(add(H,mul(post,0.12)),mul(td,-0.05)),add(add(Sh,mul(post,0.12)),mul(td,0.15)),0.085);
    if(m.arc){const Pv=m.arc.Pv;
      const base=V(Pv.x+(Pv.x>H.x?0.0:0),0); tube(ctx,V(Pv.x,0),Pv,0.08); tube(ctx,V(Pv.x-0.35,0.03),V(Pv.x+0.35,0.03),0.06);
      tube(ctx,Pv,s.pts.hand,0.06);
      if(m.horns) torqueArm(ctx,Pv,m.horns,armTheme()); else if(m.horn){plateHorn(ctx,Pv,m.horn); leverShow(ctx,Pv,m.horn);}
      else{const top=stackTower(ctx,maxX+0.15,1.25,{lift:0.04}); pulley(ctx,top); cable(ctx,[Pv,V(top.x,Pv.y),top]);}
      pivot(ctx,Pv,0.065);
    }else{
      const d=unit(sub(m.far,m.near)); dashed(ctx,add(m.near,mul(d,-0.1)),add(m.far,mul(d,0.25)),'rgba(199,208,214,.3)',2,[2,4]);
      const pul=add(m.far,mul(d,0.32)); const top=stackTower(ctx,maxX+0.2,Math.min(1.35,Math.max(0.9,pul.y+0.1)),{lift:0.04});
      tube(ctx,pul,V(top.x-0.13,pul.y),0.04); pulley(ctx,pul); pulley(ctx,V(top.x,pul.y)); cable(ctx,[s.pts.hand,pul,V(top.x,pul.y),top]); pulley(ctx,top);
    }
    handle(ctx,s.pts.hand,td);
  }
  if(m.type==='xrow'){ // Prime Extreme Row (Seitenansicht wie auf den Fotos)
    const AT=armTheme(), Pv=m.arc.Pv, sp=s.pts, td=dir(m.aT), dn=dir(m.aT-90);
    const rearX=Math.min(sp.toe.x,sp.heel.x)-0.15, frontX=Pv.x+0.22;
    tube(ctx,V(rearX,0.03),V(frontX+0.25,0.03),0.07);
    // Brust- und Sitzpolster als gekipptes L: langes Brustpolster vom Brustbein bis zum Becken, kurzes Sitzpolster
    // im rechten Winkel darunter am Gesäß. Beide sitzen auf einer gemeinsamen, höhenverstellbaren Stütze (8 Stufen).
    const H=sp.H, ce=add(add(H,mul(td,-0.175)),mul(dn,0.165)); // Ecke des L
    const c0=add(ce,mul(td,-0.04)), c1=add(add(H,mul(td,m.Lt-0.03)),mul(dn,0.165));
    const s0=add(ce,mul(dn,0.04)), s1=add(add(H,mul(td,-0.175)),mul(dn,-0.13));
    const cm=add(add(ce,mul(td,0.22)),mul(dn,0.07)), cb=V(cm.x+0.12,0.03);
    tube(ctx,cb,cm,0.065); tube(ctx,add(ce,mul(dn,0.06)),cm,0.05); tube(ctx,add(cm,mul(td,0.16)),cm,0.05);
    [0.25,0.33,0.41,0.49].forEach(y=>{if(y<cm.y-0.05){const f=(y-0.03)/(cm.y-0.03); stub(ctx,V(cb.x+(cm.x-cb.x)*f+0.045,y),0.012);}});
    pin(ctx,add(cm,mul(unit(sub(cb,cm)),0.14)));
    padBlock(ctx,s0,s1,0.085);
    padBlock(ctx,c0,c1,0.09);
    // vordere Säule, Strebe und Gehäuse mit Drehpunkt
    const colX=Pv.x+0.12; tube(ctx,V(colX,0.03),add(Pv,V(0.12,-0.05)),0.085);
    tube(ctx,V(cb.x+0.25,0.03),add(Pv,V(0.05,-0.35)),0.06);
    const hw=0.42, hh=0.26, hx=Pv.x-0.12, hy=Pv.y+0.06; ctx.fillStyle=TH.shroud; rr(ctx,X(V(hx-hw/2,0)),Y(V(0,hy+hh/2)),hw*view.sc,hh*view.sc,6); ctx.fill(); ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle=TH.stripe; ctx.fillRect(X(V(hx-hw/2+0.03,0)),Y(V(0,hy+0.02)),(hw-0.06)*view.sc,Math.max(2,0.018*view.sc));
    // Hebel, Torque Arm mit drei Aufnahmen, Griff (breit: Querstange von der Seite gesehen)
    tube(ctx,Pv,sp.hand,0.06,AT);
    if(m.horns) torqueArm(ctx,Pv,m.horns,AT);
    pivot(ctx,Pv,0.07);
    const ld=unit(sub(sp.hand,Pv));
    if(m.grip==='breit'){circ(ctx,sp.hand,0.035,'#0d0f10','#000',2); circ(ctx,sp.hand,0.014,TH.accent);}
    else handle(ctx,sp.hand,ld);
  }
  if(m.type==='hipthrust'){
    const x0=-0.55,x1=0.02,h=0.38; tube(ctx,V(x0+0.04,0),V(x0+0.04,h),0.05); tube(ctx,V(x1-0.04,0),V(x1-0.04,h),0.05); tube(ctx,V(x0-0.05,0.03),V(x1+0.05,0.03),0.05);
    padBlock(ctx,V(x0,0.42),V(x1+0.02,0.42),0.08);
    if(m.machine){const pv=V(m.S.x+0.95,0.2); tube(ctx,V(pv.x,0),pv,0.07); tube(ctx,V(-0.6,0.03),V(pv.x+0.3,0.03),0.06); tube(ctx,pv,m.bar,0.06); plates(ctx,add(pv,V(0.1,0.35))); tube(ctx,pv,add(pv,V(0.1,0.35)),0.045); pivot(ctx,pv,0.05);}
  }
  if(m.type==='curl'){
    if(m.arm>15){const ud=unit(sub(m.E,m.Sh)); const pp=cw(ud);
      const p0=add(add(m.Sh,mul(ud,0.08)),mul(pp,-0.07)), p1=add(add(m.E,mul(ud,0.02)),mul(pp,-0.07));
      tube(ctx,add(p0,mul(pp,-0.05)),V(p0.x,0),0.05); padBlock(ctx,p0,p1,0.07);}
    if(m.mode==='cable'&&m.pulley){const Pp=m.pulley; const colX=Pp.x+(Pp.x>=0?0.14:-0.14);
      tube(ctx,V(colX,0),V(colX,Math.max(Pp.y+0.2,1.9)),0.08); tube(ctx,V(colX-0.3,0.03),V(colX+0.3,0.03),0.06); tube(ctx,V(colX,Pp.y),Pp,0.035); pulley(ctx,Pp,0.05);}
  }
}

function drawLoadObjects(ctx,s){
  const m=s.machine;
  if(m.type==='hipthrust'&&!m.machine||m.type==='squat') plates(ctx,m.bar);
  if(m.type==='hipthrust'&&m.machine) circ(ctx,m.bar,0.07,COL.pad,COL.machine,2);
  if(m.type==='curl'){const h=s.pts.hand;
    if(m.mode==='cable'&&m.pulley) line(ctx,m.pulley,h,2,'#c7d0d6');
    else{seg(ctx,add(h,V(-0.06,0)),add(h,V(0.06,0)),0.025,COL.machine);
      [-0.07,0.07].forEach(o=>{const p=add(h,V(o,0));ctx.fillStyle='#1d252b';ctx.strokeStyle=COL.machine;ctx.lineWidth=2;rr(ctx,X(p)-0.025*view.sc,Y(p)-0.06*view.sc,0.05*view.sc,0.12*view.sc,4);ctx.fill();ctx.stroke();});}}
}

// ---- activation (agonist from demand, antagonist = co-contraction estimate) ----
function jointMax(key){let m=1;(curve?curve.series:[]).forEach(se=>{if(se.joint===key) m=Math.max(m,se.max);});return m;}
function activations(an){
  const out=[];
  an.forEach(q=>{
    const a=q.rel!=null?clamp(q.rel/100,0,1):clamp(q.torque/jointMax(q.key),0,1)*0.8;
    const anta=q.muscle===q.ext?q.flex:q.ext;
    out.push({mu:q.muscle,role:'Agonist',a,joint:q.key,q});
    out.push({mu:anta,role:'Antagonist',a:Math.max(0.05,0.12*a),joint:q.key,q});
  });
  return out;
}
function hex2rgb(h){h=h.replace('#','');return[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
function mixc(c1,c2,t,al=1){const a=hex2rgb(c1),b=hex2rgb(c2);const r=a.map((v,i)=>Math.round(v+(b[i]-v)*t));return `rgba(${r[0]},${r[1]},${r[2]},${al})`;}
const MBASE='#46535d';
// fusiform muscle belly between a and b, hugging the bone line, bulging toward side
function belly(ctx,a,b,side,thick,col,act,skew=0.5,ci=null){
  if(ci==null) ci=act;
  const N=18, L=sub(b,a), sd=unit(side); const outer=[],inner=[];
  for(let i=0;i<=N;i++){const s=i/N; const p=add(a,mul(L,s));
    const prof=Math.pow(Math.sin(Math.PI*Math.pow(s,Math.log(0.5)/Math.log(skew))),0.75);
    outer.push(add(p,mul(sd,0.006+thick*prof))); inner.push(add(p,mul(sd,0.004*prof)));}
  const fillC=mixc(MBASE,col,0.12+0.88*ci,0.97), deep=mixc('#20282e',col,0.2+0.6*ci,0.97);
  const mid=add(mul(add(a,b),.5),mul(sd,thick*0.5)), edge=add(mul(add(a,b),.5),mul(sd,thick*1.05));
  ctx.save();
  
  const g=ctx.createLinearGradient(X(mul(add(a,b),.5)),Y(mul(add(a,b),.5)),X(edge),Y(edge));
  g.addColorStop(0,deep);g.addColorStop(0.55,fillC);g.addColorStop(1,mixc(MBASE,col,0.1+0.9*act,0.9));
  ctx.beginPath(); outer.forEach((p,i)=>i?ctx.lineTo(X(p),Y(p)):ctx.moveTo(X(p),Y(p))); inner.slice().reverse().forEach(p=>ctx.lineTo(X(p),Y(p)));
  ctx.closePath(); ctx.fillStyle=g; ctx.fill(); ctx.shadowBlur=0;
  ctx.lineWidth=1.2; ctx.strokeStyle=mixc('#141a1e',col,0.35+0.5*act,0.9); ctx.stroke();
  // fibre highlight
  ctx.beginPath(); for(let i=3;i<=N-3;i++){const s=i/N;const p=add(add(a,mul(L,s)),mul(sd,thick*0.55*Math.pow(Math.sin(Math.PI*s),0.75)));i>3?ctx.lineTo(X(p),Y(p)):ctx.moveTo(X(p),Y(p));}
  ctx.strokeStyle=`rgba(255,255,255,${0.06+0.22*act})`; ctx.lineWidth=1.5; ctx.stroke();
  ctx.restore();
}
const MTHICK={uback:.055,glute:.085,hipflex:.045,quad:.07,ham:.055,calf:.055,tibialis:.028,biceps:.042,triceps:.046,lat:.065,frontdelt:.048,erector:.042,abs:.042};
function muscleShape(ctx,mu,P,act,st,ci){
  if(ci==null) ci=1-st; const _b=belly; const belly2=(c,a,b,sd,th,co,ac,sk=0.5)=>_b(c,a,b,sd,th,co,ac,sk,ci);
  const col=MUS[mu].c; const th=1.35*(MTHICK[mu]||.04)*(0.8+0.45*(1-st))*(0.9+0.3*act);
  const T=P.Sh&&P.H?unit(sub(P.Sh,P.H)):V(0,1);
  if(mu==='glute'&&P.K){const post=ccw(T);const tk=unit(sub(P.K,P.H));
    belly2(ctx,add(add(P.H,mul(T,0.17)),mul(post,0.06)),add(add(P.H,mul(tk,0.2)),mul(cw(tk),0.05)),unit(add(post,mul(tk,-0.7))),th,col,act);}
  if(mu==='hipflex'&&P.K){const tk=unit(sub(P.K,P.H));belly2(ctx,add(add(P.H,mul(T,0.2)),mul(cw(T),0.04)),add(add(P.H,mul(tk,0.14)),mul(ccw(tk),0.05)),unit(add(cw(T),ccw(tk))),th,col,act);}
  if(mu==='quad'){const tk=unit(sub(P.K,P.H));belly2(ctx,add(add(P.H,mul(tk,0.04)),mul(ccw(tk),0.03)),add(add(P.K,mul(tk,-0.02)),mul(ccw(tk),0.04)),ccw(tk),th,col,act,0.6);}
  if(mu==='ham'){const tk=unit(sub(P.K,P.H));belly2(ctx,add(add(P.H,mul(tk,0.06)),mul(cw(tk),0.03)),add(add(P.K,mul(tk,0.02)),mul(cw(tk),0.035)),cw(tk),th,col,act,0.45);}
  if(mu==='calf'){const sh=unit(sub(P.A,P.K));belly2(ctx,add(add(P.K,mul(sh,0.02)),mul(cw(sh),0.03)),add(add(P.A,mul(sh,-0.06)),mul(cw(sh),0.02)),cw(sh),th,col,act,0.35);}
  if(mu==='tibialis'){const sh=unit(sub(P.A,P.K));belly2(ctx,add(add(P.K,mul(sh,0.05)),mul(ccw(sh),0.03)),add(add(P.A,mul(sh,-0.05)),mul(ccw(sh),0.025)),ccw(sh),th,col,act,0.4);}
  if(mu==='biceps'){const ua=unit(sub(P.E,P.Sh));belly2(ctx,add(add(P.Sh,mul(ua,0.05)),mul(ccw(ua),0.025)),add(add(P.E,mul(ua,-0.01)),mul(ccw(ua),0.02)),ccw(ua),th,col,act,0.58);}
  if(mu==='triceps'){const ua=unit(sub(P.E,P.Sh));belly2(ctx,add(add(P.Sh,mul(ua,0.03)),mul(cw(ua),0.025)),add(add(P.E,mul(ua,0.02)),mul(cw(ua),0.025)),cw(ua),th,col,act,0.45);}
  if(mu==='lat'){belly2(ctx,add(add(P.Sh,mul(T,-0.05)),mul(ccw(T),0.06)),add(add(P.H,mul(T,0.12)),mul(ccw(T),0.06)),ccw(T),th,col,act,0.35);}
  if(mu==='frontdelt'){const ua=unit(sub(P.E,P.Sh));
    belly2(ctx,add(add(P.Sh,mul(T,-0.02)),mul(cw(T),0.06)),add(add(P.Sh,mul(T,-0.24)),mul(cw(T),0.06)),cw(T),th*0.9,col,act,0.4);
    belly2(ctx,add(add(P.Sh,mul(T,0.04)),mul(ccw(ua),0.02)),add(add(P.Sh,mul(ua,0.15)),mul(ccw(ua),0.03)),ccw(ua),th*0.8,col,act,0.4);}
  if(mu==='uback'){belly2(ctx,add(add(P.Sh,mul(T,-0.01)),mul(ccw(T),0.07)),add(add(P.Sh,mul(T,-0.24)),mul(ccw(T),0.075)),ccw(T),th,col,act,0.4);}
  if(mu==='erector'){belly2(ctx,add(add(P.H,mul(T,0.06)),mul(ccw(T),0.06)),add(add(P.Sh,mul(T,-0.06)),mul(ccw(T),0.06)),ccw(T),th,col,act,0.4);}
  if(mu==='abs'){belly2(ctx,add(add(P.H,mul(T,0.08)),mul(cw(T),0.06)),add(add(P.Sh,mul(T,-0.14)),mul(cw(T),0.06)),cw(T),th,col,act,0.5);}
}
function drawBody(ctx,s,an){
  const Pt=s.pts, c=COL.body, b=B();
  if(Pt.K2){seg(ctx,Pt.H,Pt.K2,0.13,'#2c363e');seg(ctx,Pt.K2,Pt.A2,0.09,'#2c363e');}
  seg(ctx,Pt.Sh,Pt.H,0.17,c); circ(ctx,Pt.H,0.1,c);
  seg(ctx,Pt.H,Pt.K,0.14,c); seg(ctx,Pt.K,Pt.A,0.1,c);
  ctx.beginPath();ctx.moveTo(X(Pt.heel),Y(Pt.heel));ctx.lineTo(X(Pt.A),Y(Pt.A));ctx.lineTo(X(Pt.toe),Y(Pt.toe));ctx.lineJoin='round';ctx.lineCap='round';
  ctx.lineWidth=0.042*view.sc+2.5;ctx.strokeStyle=COL.bodyEdge;ctx.stroke();ctx.lineWidth=0.042*view.sc;ctx.strokeStyle=c;ctx.stroke();
  seg(ctx,Pt.Sh,Pt.head,0.08,c); circ(ctx,Pt.head,b.head,c);
  const acts=activations(an); const seen={};
  acts.sort((x,y)=>(x.role==='Agonist')-(y.role==='Agonist')).forEach(o=>{const k=o.mu; if(seen[k]&&seen[k]>=o.a) return; seen[k]=o.a;});
  // draw once per muscle with its highest activation, weakest first
  const agon=new Set(acts.filter(o=>o.role==='Agonist').map(o=>o.mu)); const CI=mu=>(1-stretch(mu,s))*(agon.has(mu)?1:0.6);
  Object.entries(seen).sort((x,y)=>x[1]-y[1]).forEach(([mu,a])=>{if(!state.hidden.has(mu)) muscleShape(ctx,mu,Pt,a,stretch(mu,s),CI(mu));});
  seg(ctx,Pt.Sh,Pt.E,0.085,COL.limb); seg(ctx,Pt.E,Pt.hand,0.07,COL.limb);
  ['biceps','triceps'].forEach(mu=>{if(seen[mu]!=null&&!state.hidden.has(mu)) muscleShape(ctx,mu,Pt,seen[mu],stretch(mu,s),CI(mu));});
  const bw=Math.max(2,0.011*view.sc);
  [[Pt.Sh,Pt.H],[Pt.H,Pt.K],[Pt.K,Pt.A],[Pt.Sh,Pt.E],[Pt.E,Pt.hand]].forEach(([a,b2])=>line(ctx,a,b2,bw,COL.bone));
  [Pt.H,Pt.K,Pt.E,Pt.A].forEach(j=>circ(ctx,j,0.02,'#0e1316',COL.bone,bw)); circ(ctx,Pt.Sh,0.012,COL.bone);
}
function blob(ctx,p,rx,ry,ang,col,act,ci=null){ if(ci==null) ci=act;
  ctx.save(); 
  const g=ctx.createRadialGradient(X(p)-rx*view.sc*0.3,Y(p)-ry*view.sc*0.3,1,X(p),Y(p),Math.max(rx,ry)*view.sc);
  g.addColorStop(0,mixc(MBASE,col,0.1+0.9*ci,0.98));g.addColorStop(1,mixc('#20282e',col,0.2+0.6*ci,0.95));
  ctx.beginPath();ctx.ellipse(X(p),Y(p),rx*view.sc,ry*view.sc,-ang*D2R,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();
  ctx.shadowBlur=0;ctx.lineWidth=1.2;ctx.strokeStyle=mixc('#141a1e',col,0.4+0.5*act,0.9);ctx.stroke();ctx.restore();
}
function drawPlanar(ctx,s,an){
  const m=s.machine, P2=s.pts, b=B(), c=COL.body, bw=Math.max(2,0.011*view.sc);
  const mir=p=>V(-p.x,p.y);
  const acts=activations(an).filter(o=>!state.hidden.has(o.mu)); const A={}; acts.forEach(o=>A[o.mu]=Math.max(A[o.mu]||0,o.a)); const agon=new Set(acts.filter(o=>o.role==='Agonist').map(o=>o.mu)); const CI=mu=>(1-stretch(mu,s))*(agon.has(mu)?1:0.6);
  const arm=(a,e,h)=>{seg(ctx,a,e,0.085,COL.limb);seg(ctx,e,h,0.07,COL.limb);line(ctx,a,e,bw,COL.bone);line(ctx,e,h,bw,COL.bone);circ(ctx,e,0.02,'#0e1316',COL.bone,bw);circ(ctx,a,0.02,'#0e1316',COL.bone,bw);};
  if(s.view==='front'){
    floor(ctx);
    const hc=P2.C; pad(ctx,V(-0.3,hc.y-0.03),V(0.3,hc.y-0.03),0.07); seg(ctx,V(0,hc.y-0.07),V(0,0),0.05,COL.machine);seg(ctx,V(-0.25,0.02),V(0.25,0.02),0.04,COL.machine);
    [-1,1].forEach(sg=>{seg(ctx,V(0.1*sg,hc.y),V(0.12*sg,0.5),0.13,c);seg(ctx,V(0.12*sg,0.5),V(0.12*sg,0.08),0.1,c);});
    ctx.fillStyle=COL.bodyEdge;rr(ctx,X(V(-0.2,P2.ShR.y+0.04)),Y(V(0,P2.ShR.y+0.04)),0.4*view.sc,(P2.ShR.y+0.05-hc.y)*view.sc,0.08*view.sc);ctx.fill();
    ctx.fillStyle=c;rr(ctx,X(V(-0.19,P2.ShR.y+0.03)),Y(V(0,P2.ShR.y+0.03)),0.38*view.sc,(P2.ShR.y+0.03-hc.y)*view.sc,0.08*view.sc);ctx.fill();
    circ(ctx,V(0,P2.ShR.y+0.2),b.head,c);
    [1,-1].forEach(sg=>{const S=sg>0?P2.ShR:mir(P2.ShR);
      if(A.lat!=null) blob(ctx,add(S,V(-0.07*sg,-0.2)),0.05,0.14,sg*-8,MUS.lat.c,A.lat,CI('lat'));
      if(A.deltlat!=null) blob(ctx,add(S,V(0.03*sg,0.01)),0.07,0.06,0,MUS.deltlat.c,A.deltlat,CI('deltlat'));});
    arm(P2.ShR,P2.E,P2.hand); arm(mir(P2.ShR),mir(P2.E),mir(P2.hand));
  }else{
    ctx.fillStyle='#0a0d10';ctx.strokeStyle='#2c353c';ctx.lineWidth=3;rr(ctx,X(V(-0.32,0.07)),Y(V(0,0.07)),0.64*view.sc,0.34*view.sc,12);ctx.fill();ctx.stroke();
    if(P2.HR){
      [-1,1].forEach(sg=>{const h=sg>0?P2.HR:mir(P2.HR), k=sg>0?P2.K:mir(P2.K); seg(ctx,h,k,0.15,c);
        const dk=unit(sub(k,h));
        if(A.abd!=null) belly(ctx,add(h,mul(dk,0.03)),add(h,mul(dk,0.3)),V(sg*Math.abs(cw(dk).x)||sg,-0.1*0),0.05*(0.9+0.2*A.abd),MUS.abd.c,A.abd,0.5,CI('abd'));
        if(A.add!=null) belly(ctx,add(h,mul(dk,0.05)),add(h,mul(dk,0.36)),V(-sg,0),0.05*(0.9+0.2*A.add),MUS.add.c,A.add,0.5,CI('add'));
        line(ctx,h,k,bw,COL.bone);circ(ctx,h,0.02,'#0e1316',COL.bone,bw);circ(ctx,k,0.05,'#2c363e',COL.bodyEdge,2);});
      ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(X(V(0,-0.12)),Y(V(0,-0.12)),0.22*view.sc,0.14*view.sc,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=COL.bodyEdge;ctx.lineWidth=2;ctx.stroke();
      circ(ctx,V(0,-0.1),b.head*0.95,'#45535e');
    }else{
      ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(X(V(0,-0.02)),Y(V(0,-0.02)),0.24*view.sc,0.13*view.sc,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=COL.bodyEdge;ctx.lineWidth=2;ctx.stroke();
      circ(ctx,V(0,0.0),b.head*0.95,'#45535e');
      [1,-1].forEach(sg=>{
        if(A.pec!=null) blob(ctx,V(0.1*sg,0.07),0.1,0.045,0,MUS.pec.c,A.pec,CI('pec'));
        if(A.reardelt!=null) blob(ctx,V(0.15*sg,-0.09),0.08,0.04,sg*15,MUS.reardelt.c,A.reardelt,CI('reardelt'));});
      arm(P2.ShR,P2.E,P2.hand); arm(mir(P2.ShR),mir(P2.E),mir(P2.hand));
    }
  }
  const j=m.joint; if(m.padPt){const fd=unit(s.force.F); const roller=sub(m.padPt,mul(fd,0.055));
    seg(ctx,j.at,roller,0.03,COL.machine);circ(ctx,roller,0.05,COL.pad,COL.machine,2);circ(ctx,j.at,0.035,'#07090b',COL.machine,3);}
}

function drawForces(ctx,s,an,W){
  const f=s.force, fu=unit(f.F);
  ctx.save();ctx.setLineDash([9,7]);line(ctx,add(f.at,mul(fu,-4)),add(f.at,mul(fu,4)),2.2,'rgba(255,255,255,.85)','butt');ctx.restore();
  circ(ctx,f.at,0.014,'#fff');
  an.forEach(q=>{const col=MUS[q.muscle].c;
    if(q.arm<0.004){circ(ctx,q.at,0.035,null,col,3);return;}
    line(ctx,q.at,q.Q,Math.max(4,0.022*view.sc),col);
    const r=Math.min(0.045,q.arm*0.6); const u1=unit(sub(q.at,q.Q));
    const p1=add(q.Q,mul(u1,r)), p2=add(p1,mul(fu,r)), p3=add(q.Q,mul(fu,r));
    ctx.beginPath();ctx.moveTo(X(p1),Y(p1));ctx.lineTo(X(p2),Y(p2));ctx.lineTo(X(p3),Y(p3));ctx.lineWidth=2;ctx.strokeStyle=col;ctx.stroke();
    label(ctx,mul(add(q.at,q.Q),.5),(q.arm*100).toFixed(1)+' cm',col,10,0);
  });
  const m=s.machine; const aw=Math.max(7,0.03*view.sc);
  if(s.loadDraw){arrow(ctx,s.loadDraw.from,s.loadDraw.to,COL.force,aw);label(ctx,s.loadDraw.from,s.loadDraw.label,COL.force,12,-4);}
  else if(m.type==='hipthrust'){arrow(ctx,V(f.at.x,0),V(f.at.x,0.42),COL.force,aw);label(ctx,V(f.at.x,0.42),s.footLabel,COL.force,12,-4);
    const b2=s.loadArrow.at;arrow(ctx,add(b2,V(0,0.45)),add(b2,V(0,0.24)),'#c7d0d6',Math.max(5,0.02*view.sc));label(ctx,add(b2,V(0,0.45)),s.loadArrow.kg+' kg '+(m.machine?'am Hüftpolster':'Hantel'),'#c7d0d6',10,0);}
  else if(m.loadAt){arrow(ctx,add(m.loadAt,V(0,0.4)),add(m.loadAt,V(0,0.08)),COL.force,aw);label(ctx,add(m.loadAt,V(0,0.4)),W+' kg',COL.force,12,0);
    arrow(ctx,sub(f.at,V(0,0.3)),f.at,COL.react,Math.max(5,0.02*view.sc));}
  else{const from=sub(f.at,mul(fu,0.38)); arrow(ctx,from,f.at,s.assist?COL.react:COL.force,aw); label(ctx,from,(s.assist?'entlastet · ':'')+(s.loadTau!=null?fT(s.loadTau)+' am Gelenk':(s.loadLabel||'')),s.assist?COL.react:COL.force,12,-4);}
  (s.react||[]).forEach(r=>{arrow(ctx,sub(r.at,mul(unit(r.dir),0.3)),r.at,COL.react,Math.max(6,0.025*view.sc));label(ctx,sub(r.at,mul(unit(r.dir),0.3)),r.label,COL.react,-10,6,'right');});
}

let viewBox=null, handles=[], hdrag=null;
function handlesFor(s){
  const m=mach(), pre=m.p||{}, pv=P(), b=B(), H=[], Pt=s.pts, mc=s.machine; const has=id=>pv[id]!=null&&typeof pv[id]==='number';
  if(m.m==='sled'){const pl=cw(mc.fdir); if(has('u')) H.push({at:add(add(mc.Fc,mul(pl,0.44)),mul(mc.fdir,-0.03)),axis:pl,pid:'u',gain:100});
    if(has('back')){const td=dir(mc.aT);H.push({at:add(add(mc.H,mul(dir(mc.aT+90),0.13)),mul(td,b.Lt+0.14)),axis:cw(td),pid:'back',gain:R2D/(b.Lt+0.14)});}}
  if(m.m==='single'&&s.view==='side'){
    if(has('back')){const td=unit(sub(Pt.Sh,Pt.H));H.push({at:add(add(Pt.Sh,mul(ccw(td),0.13)),mul(td,0.1)),axis:ccw(td),pid:'back',gain:R2D/b.Lt});}
    if(has('lean')){const td=unit(sub(Pt.Sh,Pt.H));H.push({at:add(Pt.Sh,mul(cw(td),0.16)),axis:cw(td),pid:'lean',gain:R2D/b.Lt});}
    if(has('arm')){const ua=unit(sub(Pt.E,Pt.Sh));H.push({at:add(Pt.E,mul(cw(ua),0.1)),axis:ccw(ua),pid:'arm',gain:R2D/b.Lu});}
    if(has('hip')){const tk=unit(sub(Pt.K,Pt.H));H.push({at:add(Pt.K,mul(cw(tk),-0.12)),axis:ccw(tk),pid:'hip',gain:R2D/b.Lth});}}
  if(m.m==='pushpull'&&has('back')){const td=dir(mc.aT);H.push({at:add(add(mc.Sh,mul(dir(mc.aT+90),0.13)),mul(td,0.18)),axis:ccw(td),pid:'back',gain:R2D/b.Lt});}
  if(m.m==='hipthrust') H.push({at:add(Pt.toe,V(0.06,0.08)),axis:V(1,0),pid:'feet',gain:100});
  if(m.m==='xrow'&&has('padH')) H.push({at:add(mc.chest,V(0.05,-0.24)),axis:V(0,1),pid:'padH',gain:25});
  if(m.m==='squat') H.push({at:add(Pt.K,V(0.1,0.04)),axis:V(1,0),pid:'kneefw',gain:60});
  if(m.m==='curl'){const ua=unit(sub(Pt.E,Pt.Sh));H.push({at:add(Pt.E,mul(cw(ua),0.1)),axis:ccw(ua),pid:'arm',gain:R2D/b.Lu});}
  return H;
}
function drawHandles(ctx,hs){
  hs.forEach(h=>{const x=X(h.at),y=Y(h.at),r=15;
    ctx.save();ctx.beginPath();ctx.arc(x,y,r+7,0,Math.PI*2);ctx.fillStyle='rgba(255,107,61,.12)';ctx.fill();
    ctx.beginPath();ctx.arc(x,y,r+3,0,Math.PI*2);ctx.fillStyle='#0b0f12';ctx.fill();
    const g=ctx.createRadialGradient(x-4,y-5,2,x,y,r);g.addColorStop(0,'#ff8a5c');g.addColorStop(1,'#d2401c');
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();
    const d=unit(V(h.axis.x,-h.axis.y)), n=ccw(d), L=8, hw=4.5; ctx.strokeStyle='#160a05';ctx.fillStyle='#160a05';ctx.lineWidth=2.4;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x-d.x*(L-3),y-d.y*(L-3));ctx.lineTo(x+d.x*(L-3),y+d.y*(L-3));ctx.stroke();
    [1,-1].forEach(sg=>{const tx=x+d.x*L*sg,ty=y+d.y*L*sg;ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx-d.x*hw*sg+n.x*hw,ty-d.y*hw*sg+n.y*hw);ctx.lineTo(tx-d.x*hw*sg-n.x*hw,ty-d.y*hw*sg-n.y*hw);ctx.closePath();ctx.fill();});
    ctx.restore();});
}
function buildLegend(cs,RF){
  const acts=activations(cs.an); const rows=acts.map(o=>{ const rm=RF&&RF.mus[o.mu+o.joint];const c=MUS[o.mu].c; const pct=Math.round(o.a*100); const ci=(1-stretch(o.mu,cs.s))*(o.role==='Agonist'?1:0.6);
    return `<div class="lrow"><i class="sw" style="background:${mixc(MBASE,c,0.12+0.88*ci)};${state.hidden.has(o.mu)?'opacity:.25':''}"></i><span><b style="color:${c}">${MUS[o.mu].name}</b> <em>${o.role} · ${JNAME[o.joint]}</em></span><span class="pc" title="Kontraktion / Belastung">${Math.round((1-stretch(o.mu,cs.s))*100)} % ${dl((1-stretch(o.mu,cs.s))*100,rm&&rm.c)} · ${pct} % ${dl(o.a*100,rm&&rm.a)}</span></div>`;}).join('');
  const main=acts[0]?MUS[acts[0].mu].c:'#38e3a1';
  $('legMus').innerHTML=rows+`<div class="lscale"><span>Farbe</span><div class="grad" style="background:linear-gradient(90deg,${mixc(MBASE,main,0.12)},${mixc(MBASE,main,0.6)},${main})"></div><div class="gl"><span>gedehnt · blass</span><span>stark kontrahiert · kräftig</span></div><span></span><div class="gl" style="grid-column:2"><span>Zahlen je Muskel: Kontraktion · Belastung, dahinter die Änderung in %</span></div></div>`;
  $('legLever').innerHTML=cs.an.map(q=>`<div class="lrow"><i class="ln" style="background:${MUS[q.muscle].c}"></i><span>Hebelarm ${JNAME[q.key]}: <b>${(q.arm*100).toFixed(1)} cm</b> ${dl(q.arm,RF&&RF.by[q.key]&&RF.by[q.key].arm)} · ${fT(q.torque)} ${dl(q.torque,RF&&RF.by[q.key]&&RF.by[q.key].torque)}</span></div>`).join('')
    +`<div class="lrow"><i class="ln" style="background:rgba(255,107,61,.85);height:3px"></i><span>Hebel der Scheiben bzw. Nockenradius am Drehpunkt</span></div>
      <div class="lrow"><i class="pv"></i><span>Drehpunkt der Maschine</span></div>
      <div class="lrow"><i class="hd"></i><span>Verstellpunkt – ziehen zum Einstellen</span></div>`;
}
function computeViewBox(){
  let xs=[],ys=[];
  const off=document.createElement('canvas').getContext('2d'); const sv=view; view={sc:100,ox:0,oy:0};
  for(const t of [0,0.25,0.5,0.75,1]){const s=solveAt(t); s.bb.forEach(p=>{xs.push(p.x);ys.push(p.y);}); xs.push(s.force.at.x); ys.push(s.force.at.y);
    if(s.view!=='top'&&s.view!=='front'){REC=[]; TH=themeOf(mach()); try{drawMachine(off,s,state.load);}catch(e){console.error("vb",e.message)} REC.forEach(p=>{if(isFinite(p.x)&&isFinite(p.y)){xs.push(p.x);ys.push(p.y);}}); REC=null;}}
  view=sv;
  const s0=solveAt(0); let x0=Math.min(...xs)-0.25,x1=Math.max(...xs)+0.3,y0=Math.min(...ys,s0.view==='top'?-0.6:0)-0.08,y1=Math.max(...ys)+0.28;
  viewBox={x0,x1,y0:Math.min(y0,-0.05),y1};
}
function drawScene(){
  const s=solveAt(state.t); addShFlex(s); const an=analyze(s); TH=themeOf(mach());
  const {w,h}=fit(scene,sctx); const v=viewBox; const sc=Math.min(w/(v.x1-v.x0),(h-60)/(v.y1-v.y0));
  const bx=(w-(v.x1-v.x0)*sc)/2-v.x0*sc, by=h-12-((h-60)-(v.y1-v.y0)*sc)/2+v.y0*sc; const Z=state.zoom;
  view={sc:sc*Z.z,ox:bx*Z.z+Z.tx,oy:by*Z.z+Z.ty};
  sctx.clearRect(0,0,w,h); sctx.fillStyle='#151c21'; sctx.fillRect(0,0,w,h);
  if(s.view==='top'||s.view==='front'){ drawPlanar(sctx,s,an); }
  else { drawMachine(sctx,s,state.load); drawBody(sctx,s,an); drawLoadObjects(sctx,s); }
  drawForces(sctx,s,an,state.load);
  handles=handlesFor(s); drawHandles(sctx,handles);
  if(s.view==='top'||s.view==='front'){sctx.font='600 12px "Barlow Condensed",sans-serif';sctx.fillStyle='#8b9ba5';sctx.textAlign='right';sctx.fillText(s.view==='top'?'ANSICHT VON OBEN':'ANSICHT VON VORN',w-14,26);}
  return{s,an};
}


// ---------- Anzeige: Einheit, Vergleich, Muskelauswahl ----------
const fT=v=>state.unit==='kg'?(v/G).toFixed(1)+' kg·m':Math.round(v)+' Nm';
const fTn=v=>state.unit==='kg'?(v/G).toFixed(1):String(Math.round(v));
const uT=()=>state.unit==='kg'?'kg·m':'Nm';
function dl(cur,ref){ if(ref==null||cur==null||!isFinite(ref)) return '';
  if(Math.abs(ref)<1e-6) return Math.abs(cur)<1e-6?'<i class="dl eq">±0 %</i>':'<i class="dl up">▲ neu</i>';
  const p=(cur-ref)/Math.abs(ref)*100; if(Math.abs(p)<0.5) return '<i class="dl eq">±0 %</i>';
  return p>0?`<i class="dl up">▲ +${p<10?p.toFixed(1):Math.round(p)} %</i>`:`<i class="dl down">▼ −${-p<10?(-p).toFixed(1):Math.round(-p)} %</i>`; }
function defaultsOf(){const m=mach();const o={};model().params(m.p||{},m).forEach(x=>{if(x.val!==undefined)o[x.id]=x.val;});return o;}
function refState(){
  const m=mach(), md=model(), pre=m.p||{};
  let t=0, params=P(), load=state.load;
  if(state.cmp==='base'){t=state.t;params=defaultsOf();load=md.defaultLoad(pre,m);}
  if(state.cmp==='ref'&&state.ref&&state.ref.id===m.id){t=state.ref.t;params=state.ref.params;load=state.ref.load;}
  const s=md.build(t,pre,params,B(),load,{capShape:capShapeFn}); addShFlex(s); const an=analyze(s); const out={s,an,by:{}};
  an.forEach(q=>{const ag=q.rel!=null?clamp(q.rel,0,100):clamp(q.torque/jointMax(q.key),0,1)*80; out.by[q.key]={...q,ag,contr:(1-stretch(q.muscle,s))*100};});
  const acts=activations(an); out.mus={}; acts.forEach(o=>{out.mus[o.mu+o.joint]={a:o.a*100,c:(1-stretch(o.mu,s))*100};});
  return out;
}
function cmpNote(){const m=mach();
  if(state.cmp==='start') return 'Vergleich mit der Startposition der Bewegung bei gleichen Einstellungen.';
  if(state.cmp==='base') return 'Vergleich mit der Grundeinstellung und Standardlast der Maschine in derselben Position.';
  if(state.ref&&state.ref.id===m.id) return 'Vergleich mit deiner gemerkten Referenz.';
  return 'Noch keine Referenz für diese Maschine gemerkt – verglichen wird mit der Startposition.';}
function buildMusChips(cs){
  const acts=activations(cs.an); const seen=[]; acts.forEach(o=>{if(!seen.includes(o.mu)) seen.push(o.mu);});
  $('musChips').innerHTML=seen.map(mu=>`<button data-mu="${mu}" aria-pressed="${!state.hidden.has(mu)}"><i style="background:${MUS[mu].c}"></i>${MUS[mu].name}</button>`).join('');
  $('musChips').querySelectorAll('button').forEach(b=>b.onclick=()=>{const mu=b.dataset.mu; state.hidden.has(mu)?state.hidden.delete(mu):state.hidden.add(mu); update(false);});
}

// ---------- chart ----------
function niceStep(r){const p=Math.pow(10,Math.floor(Math.log10(r||1)));const n=r/p;return(n<1.5?1:n<3?2:n<7?5:10)*p;}
function drawChart(cs){
  const md=model(), m=mach(); const {w,h}=fit(chart,cctx); const c=cctx; c.clearRect(0,0,w,h);
  const rel=state.mode==='rel';
  const padL=48,padR=16,padT=26,padB=34; const pw=w-padL-padR, ph=h-padT-padB;
  const xs=curve.rows.map(r=>r.x); const xmin=Math.min(...xs), xmax=Math.max(...xs);
  const cv=rel?1:(state.unit==='kg'?1/G:1); const ser=(rel?curve.series.filter(s=>s.hasCap):curve.series).filter(s=>!state.hidden.has(s.m));
  let ymaxRaw=10; ser.forEach(se=>se.pts.forEach((p,i)=>{const v=rel?(p.rel||0):Math.max(p.y,se.hasCap&&!rel?(se.capPts[i].y||0):0)*cv;if(v>ymaxRaw)ymaxRaw=v;}));
  if(rel) ymaxRaw=Math.max(ymaxRaw,100);
  const ys=niceStep(ymaxRaw/4); const ymax=Math.ceil(ymaxRaw*1.05/ys)*ys;
  const px=x=>padL+(x-xmin)/((xmax-xmin)||1)*pw, py=y=>padT+ph-(y/ymax)*ph;
  c.font='500 11px "JetBrains Mono",ui-monospace,monospace';c.textBaseline='middle';
  for(let y=0;y<=ymax+1e-6;y+=ys){c.strokeStyle='#222c33';c.lineWidth=1;c.beginPath();c.moveTo(padL,py(y));c.lineTo(w-padR,py(y));c.stroke();c.fillStyle='#8b9ba5';c.textAlign='right';c.fillText((ys<1?y.toFixed(1):Math.round(y))+(rel?'%':''),padL-8,py(y));}
  if(rel){c.strokeStyle='rgba(255,107,61,.5)';c.setLineDash([3,3]);c.beginPath();c.moveTo(padL,py(100));c.lineTo(w-padR,py(100));c.stroke();c.setLineDash([]);}
  const xst=niceStep(((xmax-xmin)||10)/6); const unitX=md.xLabel==='Bewegungsweg'?'%':'°';
  for(let x=Math.ceil(xmin/xst)*xst;x<=xmax+1e-6;x+=xst){c.fillStyle='#8b9ba5';c.textAlign='center';c.fillText(Math.round(x)+unitX,px(x),h-padB+14);}
  c.textAlign='left';c.fillStyle='#56656f';c.fillText(rel?'% der Maximalkraft':uT(),4,padT-14);
  c.textAlign='right';c.fillText((curXLabel())+' →',w-padR,h-6);
  if(!ser.length){c.fillStyle='#8b9ba5';c.textAlign='center';c.fillText('Für diese Muskeln gibt es im Modell noch keine Kraft-Winkel-Daten.',w/2,h/2);}
  ser.forEach(se=>{const col=MUS[se.m].c;
    const pts=se.pts.map(p=>({x:p.x,y:rel?(p.rel||0):p.y*cv}));
    if(!rel){const g=c.createLinearGradient(0,padT,0,padT+ph);g.addColorStop(0,col+'40');g.addColorStop(1,col+'00');
      c.beginPath();pts.forEach((p,i)=>i?c.lineTo(px(p.x),py(p.y)):c.moveTo(px(p.x),py(p.y)));c.lineTo(px(pts[pts.length-1].x),py(0));c.lineTo(px(pts[0].x),py(0));c.closePath();c.fillStyle=g;c.fill();}
    c.beginPath();pts.forEach((p,i)=>i?c.lineTo(px(p.x),py(p.y)):c.moveTo(px(p.x),py(p.y)));c.strokeStyle=col;c.lineWidth=2.5;c.lineJoin='round';c.stroke();
    if(!rel&&se.hasCap){c.save();c.setLineDash([6,5]);c.globalAlpha=.7;c.beginPath();se.capPts.forEach((p,i)=>{const y=(p.y||0)*cv;i?c.lineTo(px(p.x),py(y)):c.moveTo(px(p.x),py(y));});c.strokeStyle=col;c.lineWidth=1.5;c.stroke();c.restore();}
  });
  const xc=cs.s.x; c.strokeStyle='rgba(255,255,255,.55)';c.setLineDash([4,4]);c.beginPath();c.moveTo(px(xc),padT);c.lineTo(px(xc),padT+ph);c.stroke();c.setLineDash([]);
  cs.an.forEach(q=>{if(state.hidden.has(q.muscle)) return; const v=rel?q.rel:q.torque*cv; if(v==null) return; c.beginPath();c.arc(px(xc),py(v),5,0,Math.PI*2);c.fillStyle=MUS[q.muscle].c;c.fill();c.strokeStyle='#0e1316';c.lineWidth=2;c.stroke();});
  let lx=padL+6; c.font='600 12px "Barlow",system-ui,sans-serif';c.textAlign='left';
  ser.forEach(se=>{const t=MUS[se.m].name+' ('+JNAME[se.joint]+')';c.fillStyle=MUS[se.m].c;c.fillRect(lx,padT-12,12,3);c.fillStyle='#c9d4d9';c.fillText(t,lx+16,padT-10);lx+=c.measureText(t).width+34;});
  if(!rel&&ser.some(s=>s.hasCap)){c.fillStyle='#8b9ba5';c.fillText('- - - Maximalkraft ('+(limbs()===2?'beide Seiten':'ein Arm')+')',lx,padT-10);}
  const main=curve.series.slice().sort((a,b)=>b.max-a.max)[0];
  if(main){const pk=main.pts.reduce((a,b)=>b.y>a.y?b:a);
    let txt=`Spitze ${MUS[main.m].name}: ${fT(pk.y)} bei ${Math.round(pk.x)}${unitX} ${curXLabel()}.`;
    if(main.hasCap){const pr=main.pts.reduce((a,b)=>(b.rel||0)>(a.rel||0)?b:a); txt+=` Relativ am schwersten bei ${Math.round(pr.x)}${unitX} (${Math.round(pr.rel)} % der Maximalkraft).`;}
    $('chartNote').textContent=txt;}
}
function curXLabel(){const md=model(),m=mach(); return m.m==='single'?SJ[m.p.m].xLabel:md.xLabel;}

// ---------- UI ----------
function resLabel(m){
  if(m.t==='F') return 'Freie Übung';
  const r=(m.p||{}).res; const arc=(m.p||{}).arc;
  if(r==='prime') return 'Prime Smart Cam (verstellbar)';
  if(r==='cam') return 'Gewichtsblock mit Nocke';
  if(r==='lever') return (m.p.prime?'Prime Torque Arm · ':'')+'Scheiben am Hebel';
  if(r==='grav') return arc?'Scheiben am Hebelarm':'Scheiben auf Schlitten';
  if(r==='stack') return arc?'Gewichtsblock, Hebelarme':'Gewichtsblock, Seilzug';
  return '';
}
function buildList(){
  const box=$('list'); box.innerHTML=''; const q=state.q.trim().toLowerCase();
  const items=ALL.filter(m=>(state.brand==='Alle'||m.b===state.brand)&&(!q||(m.n+' '+m.nr+' '+m.s+' '+m.b+' '+(m.mg||[]).join(' ')).toLowerCase().includes(q)));
  let total=0;
  GROUPS.forEach(g=>{const its=items.filter(m=>m.m&&m.g===g); if(!its.length) return; total+=its.length;
    const h=document.createElement('div');h.className='grp';h.textContent=g;box.appendChild(h);
    its.sort((a,b)=>(a.b+a.nr+a.n).localeCompare(b.b+b.nr+b.n)).forEach(m=>box.appendChild(item(m,true)));});
  const un=items.filter(m=>!m.m);
  if(un.length){const h=document.createElement('div');h.className='grp';h.textContent='Noch nicht modelliert ('+un.length+')';box.appendChild(h);un.forEach(m=>box.appendChild(item(m,false)));}
  $('count').textContent=`${ALL.filter(m=>m.m).length} von ${ALL.length} Maschinen und Übungen modelliert`;
}
function item(m,ok){const b=document.createElement('button');b.className='mi'+(m.id===state.id?' on':'');b.disabled=!ok;b.id='mi-'+m.id;
  b.innerHTML=`<span class="br br-${m.b.toLowerCase()}">${m.b}</span><span class="nm">${m.nr?'<b>'+m.nr+'</b> ':''}${m.b==='Prime'?'<b>'+m.s+'</b> ':''}${m.n}</span><span class="ty" title="${m.t==='S'?'Selektorisiert':m.t==='P'?'Plate Loaded':'Frei'}">${m.t}</span>`;
  if(ok) b.onclick=()=>{select(m.id); if(window.matchMedia('(max-width: 980px)').matches) $('side').classList.remove('open');};
  return b;}
function select(id){postParent({type:'hebel-labor:machine',id});state.id=id;state.zoom={z:1,tx:0,ty:0};if(typeof zoomUI==='function')zoomUI();try{localStorage.setItem('hebel-labor-v2',JSON.stringify({id}))}catch(e){}; state.load=null; state.t=0.35; buildAll();}
function markPresets(){const m=mach(),pv=P();(model().params(m.p||{},m).find(x=>x.type==='preset')||{opts:[]}).opts.forEach(([l,o],i)=>{const el=$('p-prog-'+i); if(el) el.setAttribute('aria-pressed',Object.entries(o).every(([k,v])=>pv[k]===v));});}
function buildParams(){
  const m=mach(), md=model(), pv=P(), box=$('params'); box.innerHTML='';
  md.params(m.p||{},m).forEach(pp=>{
    if(pp.only&&pv.mode!==pp.only) return;
    const d=document.createElement('div');d.className='ctrl';
    if(pp.type==='preset'){const cur=o=>Object.entries(o).every(([k,v])=>pv[k]===v);
      d.innerHTML=`<div class="row"><span>${pp.label}</span></div><div class="seg">${pp.opts.map(([l,o],i)=>`<button id="p-${pp.id}-${i}" aria-pressed="${cur(o)}">${l}</button>`).join('')}</div>`;
      box.appendChild(d); pp.opts.forEach(([l,o],i)=>{$(`p-${pp.id}-${i}`).onclick=()=>{Object.assign(pv,o);buildParams();refresh();};}); return;}
    if(pp.type==='seg'){d.innerHTML=`<div class="row"><span>${pp.label}</span></div><div class="seg">${pp.opts.map(([v,l])=>`<button id="p-${pp.id}-${v}" aria-pressed="${pv[pp.id]===v}">${l}</button>`).join('')}</div>`;
      box.appendChild(d); pp.opts.forEach(([v])=>{$(`p-${pp.id}-${v}`).onclick=()=>{pv[pp.id]=v;buildParams();refresh();};}); return;}
    const fmt=pp.fmt||(v=>v+pp.unit);
    d.innerHTML=`<div class="row"><label for="p-${pp.id}">${pp.label}</label><span class="val" id="pv-${pp.id}">${fmt(pv[pp.id])}</span></div>
      <input type="range" id="p-${pp.id}" min="${pp.min}" max="${pp.max}" step="${pp.step}" value="${pv[pp.id]}">
      <div class="ends"><span>${pp.ends[0]}</span><span>${pp.ends[1]}</span></div>`;
    box.appendChild(d);
    $('p-'+pp.id).oninput=e=>{pv[pp.id]=+e.target.value;$('pv-'+pp.id).textContent=fmt(pv[pp.id]);if(/^w[BME]$/.test(pp.id)) markPresets(); refresh();};
  });
}
function buildAll(){
  const m=mach(), md=model(); const pre=m.p||{};
  if(state.load==null) state.load=md.defaultLoad(pre,m);
  buildList(); buildParams();
  { $('load').closest('.ctrl').hidden=!!pre.prime; }
  $('mBrand').textContent=m.b+(m.s?' · '+m.s:''); $('mName').textContent=(m.nr?m.nr+' ':'')+m.n;
  $('mType').textContent=m.t==='S'?'Selektorisiert':m.t==='P'?'Plate Loaded':'Frei';
  $('mRes').textContent=resLabel(m);
  $('mLink').hidden=!m.u; if(m.u) $('mLink').href=m.u;
  const pl=typeof md.posLabels==='function'?md.posLabels(pre):md.posLabels;
  $('posL').textContent=pl[0];$('posR').textContent=pl[1];
  const mx=Math.max(100,Math.ceil(state.load*2.5/50)*50); $('load').max=mx; $('load').step=mx>150?5:1; $('load').value=state.load;
  $('tip').textContent=m.m==='single'?SJ[pre.m].tip:md.tip(pre);
  refresh();
}
function refresh(){buildCapShape();computeViewBox();update(true);}
function renderRatio(cs,RF){
  const rc=$('ratioCard');
  if(cs.an.length===2){rc.hidden=false; const [a,b2]=cs.an; const sum=(a.torque+b2.torque)||1;
    const L=b2, R=a; // knee/elbow left, hip/shoulder right
    const rL=RF.by[L.key],rR=RF.by[R.key]; const rs=rL&&rR?(rL.torque+rR.torque)||1:null;
    $('rL').innerHTML=`${MUS[L.muscle].name} ${Math.round(L.torque/sum*100)}% ${rs?dl(L.torque/sum,rL.torque/rs):''}`;$('rL').style.color=MUS[L.muscle].c;
    $('rR').innerHTML=`${MUS[R.muscle].name} ${Math.round(R.torque/sum*100)}% ${rs?dl(R.torque/sum,rR.torque/rs):''}`;$('rR').style.color=MUS[R.muscle].c;
    $('rbL').style.width=(L.torque/sum*100)+'%';$('rbL').style.background=MUS[L.muscle].c;
    $('rbR').style.width=(R.torque/sum*100)+'%';$('rbR').style.background=MUS[R.muscle].c;
  } else rc.hidden=true;
}
function renderJoints(cs,RF){
  const box=$('joints'); box.innerHTML='';
  cs.an.forEach(q=>{const mu=MUS[q.muscle]; const st=stretch(q.muscle,cs.s);
    const el=document.createElement('div');el.className='jc';el.style.setProperty('--c',mu.c);
    const R0=RF.by[q.key]||null;
    const relTxt=q.rel!=null?`<div><b class="${q.rel>100?'hot':''}">${Math.round(q.rel)}%</b>${dl(q.rel,R0&&R0.rel)}<span>der Maximalkraft</span></div>`:`<div><b>${Math.round(q.angle)}°</b>${dl(q.angle,R0&&R0.angle)}<span>Gelenkwinkel</span></div>`;
    const ag=q.rel!=null?clamp(q.rel,0,100):clamp(q.torque/jointMax(q.key),0,1)*80; const an2=q.muscle===q.ext?q.flex:q.ext;
    el.innerHTML=`<div class="top"><span class="mus">${mu.name}${state.hidden.has(q.muscle)?' <small style="color:var(--faint)">(im Bild ausgeblendet)</small>':''}</span><span class="joint">Agonist · ${JNAME[q.key]} · ${mu.latin}</span></div>
      <div class="act"><div class="abar"><span style="width:${Math.round(ag)}%;background:${mixc(MBASE,mu.c,0.18+0.82*ag/100)}"></span></div><span>Belastung (Aktivierung) ≈ ${Math.round(ag)} % ${dl(ag,R0&&R0.ag)}${q.rel==null?' (relativ, ohne Kraftdaten)':''}</span></div>
      <div class="anta"><i style="background:${mixc(MBASE,MUS[an2].c,0.3)}"></i>Gegenspieler: <b style="color:${MUS[an2].c}">${MUS[an2].name}</b> · ca. ${Math.round(Math.max(5,0.12*ag))} % Ko-Kontraktion (Schätzung)</div>
      <div class="nums"><div><b>${(q.arm*100).toFixed(1)}</b>${dl(q.arm,R0&&R0.arm)}<span>Hebel cm</span></div><div><b>${fTn(q.torque)}</b>${dl(q.torque,R0&&R0.torque)}<span>Moment ${uT()}</span></div>${relTxt}</div>
      <div class="len"><div class="bar"><span style="width:${Math.round(6+(1-st)*94)}%;background:${mixc(MBASE,mu.c,0.12+0.88*(1-st))};opacity:1"></span></div><div class="t"><span>gedehnt</span><span>Kontraktion ≈ ${Math.round((1-st)*100)} % ${dl((1-st)*100,R0&&R0.contr)}</span><span>verkürzt</span></div></div>`;
    box.appendChild(el);});
}
// Gegen „Zappeln“ beim Abspielen: Nach jeder Änderung von Maschine oder Einstellung einmal über den ganzen Weg
// rendern und die größte Höhe der Infofelder als Mindesthöhe festhalten. So schiebt sich beim Abspielen nichts.
const STABLE=['legLever','legMus','joints','ratioCard']; let warnSlot='', stabT=0;
function stabilizeLayout(){
  const els=STABLE.map(id=>$(id)); els.forEach(e=>e.style.minHeight='');
  const mx=els.map(()=>0); const RF=refState(); warnSlot='';
  for(let k=0;k<=24;k++){const s=solveAt(k/24); addShFlex(s); const cs={s,an:analyze(s)}; if(s.warn&&s.warn.length>warnSlot.length) warnSlot=s.warn;
    buildLegend(cs,RF); renderJoints(cs,RF); renderRatio(cs,RF); els.forEach((e,i)=>{mx[i]=Math.max(mx[i],e.getBoundingClientRect().height);});}
  els.forEach((e,i)=>{e.style.minHeight=Math.ceil(mx[i])+'px';});
}
let stableW=0; window.addEventListener('resize',()=>{if(Math.abs(window.innerWidth-stableW)>2){stableW=window.innerWidth; stabilizeLayout();}});
function update(resample){
  const m=mach(), md=model();
  state.load=+$('load').value; $('loadVal').textContent=state.load+' kg';
  state.height=+$('height').value; $('heightVal').textContent=state.height+' cm';
  state.mass=+$('mass').value; $('massVal').textContent=state.mass+' kg';
  $('pos').value=Math.round(state.t*1000);
  const rs=resample||!curve; if(rs) sample();
  if(rs){ stabilizeLayout(); clearTimeout(stabT); stabT=setTimeout(()=>{stabilizeLayout(); update(false);},0); }
  const cs=drawScene();
  const ux=curXLabel()==='Bewegungsweg'?' %':'°';
  $('posVal').textContent=Math.round(cs.s.x)+ux+' '+curXLabel();
  drawChart(cs); const RF=refState(); buildLegend(cs,RF); buildMusChips(cs); $('cmpNote').textContent=cmpNote();
  renderJoints(cs,RF);
  renderRatio(cs,RF);
  STABLE.forEach(id=>{const e=$(id), h=e.getBoundingClientRect().height; if(h>(parseFloat(e.style.minHeight)||0)) e.style.minHeight=Math.ceil(h)+'px';});
  // Warnfeld: Kommt irgendwo im Bewegungsweg eine Warnung vor, bleibt sein Platz reserviert (unsichtbar)
  const wn=cs.s.warn, wb=$('warn'); wb.hidden=!(wn||warnSlot); wb.textContent=wn||warnSlot||''; wb.style.visibility=wn?'visible':'hidden';
}

document.querySelectorAll('#unitSeg button').forEach(b=>b.onclick=()=>{state.unit=b.dataset.u;document.querySelectorAll('#unitSeg button').forEach(x=>x.setAttribute('aria-pressed',x===b));update(false);});
document.querySelectorAll('#cmpSeg button').forEach(b=>b.onclick=()=>{state.cmp=b.dataset.c;document.querySelectorAll('#cmpSeg button').forEach(x=>x.setAttribute('aria-pressed',x===b));update(false);});
$('setRef').onclick=()=>{state.ref={id:mach().id,t:state.t,params:JSON.parse(JSON.stringify(P())),load:state.load};state.cmp='ref';document.querySelectorAll('#cmpSeg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.c==='ref'));update(false);};
$('musAll').onclick=()=>{state.hidden.clear();update(false);};
$('pos').oninput=e=>{state.t=+e.target.value/1000;stop();update(false);};
$('load').oninput=()=>update(true);
$('height').oninput=()=>{computeViewBox();buildCapShape();update(true);};
$('mass').oninput=()=>update(true);
$('search').oninput=e=>{state.q=e.target.value;buildList();};
document.querySelectorAll('#brands button').forEach(b=>b.onclick=()=>{state.brand=b.dataset.b;document.querySelectorAll('#brands button').forEach(x=>x.setAttribute('aria-pressed',x===b));buildList();});
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{state.mode=b.dataset.m;document.querySelectorAll('#modes button').forEach(x=>x.setAttribute('aria-pressed',x===b));update(false);});
$('pick').onclick=()=>$('side').classList.toggle('open');

let last=0,raf=0; const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function loop(ts){if(!state.playing) return; const dt=last?Math.min(0.05,(ts-last)/1000):0; last=ts;
  state.phase+=dt*(reduce?0.35:0.65); state.t=0.5-0.5*Math.cos(state.phase*Math.PI); update(false); raf=requestAnimationFrame(loop);}
function setIcon(){$('playIcon').innerHTML=state.playing?'<path d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z"/>':'<path d="M5 3l12 7-12 7z"/>';$('play').setAttribute('aria-label',state.playing?'Pause':'Bewegung abspielen');}
function start(){state.playing=true;state.phase=Math.acos(clamp(1-2*state.t,-1,1))/Math.PI;last=0;setIcon();raf=requestAnimationFrame(loop);}
function stop(){state.playing=false;cancelAnimationFrame(raf);setIcon();}
$('play').onclick=()=>state.playing?stop():start();
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!['INPUT','BUTTON'].includes(e.target.tagName)){e.preventDefault();state.playing?stop():start();}});
let drag=false,dx0=0,t0=0,pan=null; const ptrs=new Map(); let pinch=null;
const rel=e=>{const r=scene.getBoundingClientRect();return V(e.clientX-r.left,e.clientY-r.top);};
function hitHandle(e){const p=rel(e);return handles.find(h=>Math.hypot(X(h.at)-p.x,Y(h.at)-p.y)<22);}
function zoomAt(p,f){const Z=state.zoom; const z2=clamp(Z.z*f,1,8); const k=z2/Z.z; if(k===1&&z2!==1) return;
  Z.tx=p.x-(p.x-Z.tx)*k; Z.ty=p.y-(p.y-Z.ty)*k; Z.z=z2; if(z2===1){Z.tx=0;Z.ty=0;} zoomUI(); update(false);}
function zoomReset(){state.zoom={z:1,tx:0,ty:0};zoomUI();update(false);}
function zoomUI(){const z=state.zoom.z;$('zoomVal').textContent=Math.round(z*100)+' %';$('zoomHint').hidden=z<=1;$('zoomReset').disabled=z<=1;scene.style.cursor=z>1?'grab':'ew-resize';}
function center(){const r=scene.getBoundingClientRect();return V(r.width/2,r.height/2);}
$('zoomIn').onclick=()=>zoomAt(center(),1.4); $('zoomOut').onclick=()=>zoomAt(center(),1/1.4); $('zoomReset').onclick=zoomReset;
scene.addEventListener('wheel',e=>{e.preventDefault();zoomAt(rel(e),Math.exp(-e.deltaY*0.0015));},{passive:false});
scene.addEventListener('dblclick',e=>{if(state.zoom.z>=7.9) zoomReset(); else zoomAt(rel(e),2);});
scene.addEventListener('pointerdown',e=>{stop();scene.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,rel(e));
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch={d:len(sub(a,b)),m:mul(add(a,b),.5)};drag=false;pan=null;hdrag=null;return;}
  const h=hitHandle(e);
  if(h){const pv=P();hdrag={h,x0:e.clientX,y0:e.clientY,v0:pv[h.pid]};return;}
  if(state.zoom.z>1&&!e.shiftKey){pan={x:e.clientX,y:e.clientY,tx:state.zoom.tx,ty:state.zoom.ty};scene.style.cursor='grabbing';return;}
  drag=true;dx0=e.clientX;t0=state.t;});
scene.addEventListener('pointermove',e=>{
  if(ptrs.has(e.pointerId)) ptrs.set(e.pointerId,rel(e));
  if(pinch&&ptrs.size===2){const [a,b]=[...ptrs.values()];const d=len(sub(a,b)),m2=mul(add(a,b),.5);
    state.zoom.tx+=m2.x-pinch.m.x; state.zoom.ty+=m2.y-pinch.m.y; zoomAt(m2,d/(pinch.d||d)); pinch={d,m:m2}; return;}
  if(hdrag){const m=mach(),pv=P();const meta=model().params(m.p||{},m).find(p=>p.id===hdrag.h.pid); if(!meta) return;
    const dw=V((e.clientX-hdrag.x0)/view.sc,-(e.clientY-hdrag.y0)/view.sc); let v=hdrag.v0+dot(dw,hdrag.h.axis)*hdrag.h.gain;
    v=clamp(Math.round(v/meta.step)*meta.step,meta.min,meta.max); if(v!==pv[meta.id]){pv[meta.id]=v; const el=$('p-'+meta.id); if(el){el.value=v;$('pv-'+meta.id).textContent=(meta.fmt||(x=>x+meta.unit))(v);} update(true);} return;}
  if(pan){state.zoom.tx=pan.tx+(e.clientX-pan.x);state.zoom.ty=pan.ty+(e.clientY-pan.y);update(false);return;}
  if(!drag){scene.style.cursor=hitHandle(e)?'pointer':(state.zoom.z>1?'grab':'ew-resize');return;}
  state.t=clamp(t0+(e.clientX-dx0)/scene.getBoundingClientRect().width*1.4,0,1);update(false);});
const endPtr=e=>{ptrs.delete(e.pointerId); if(ptrs.size<2) pinch=null; drag=false; if(pan){pan=null;scene.style.cursor=state.zoom.z>1?'grab':'ew-resize';} if(hdrag){hdrag=null;refresh();}};
scene.addEventListener('pointerup',endPtr); scene.addEventListener('pointercancel',endPtr);
document.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA'].includes(e.target.tagName))return; if(e.key==='+'||e.key==='=')zoomAt(center(),1.4); else if(e.key==='-')zoomAt(center(),1/1.4); else if(e.key==='0')zoomReset();});
new ResizeObserver(()=>{if(viewBox)update(false);}).observe(scene);
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>viewBox&&update(false));
buildAll();
postParent({type:'hebel-labor:ready',id:state.id,machines:ALL.filter(m=>m.m).map(m=>m.id)});

})();
