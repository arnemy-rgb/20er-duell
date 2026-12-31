// Recherchierte Rohdaten für die Listen-Erweiterung November 2026 (Gruppe B Ranglisten, Gruppe C, Champions League).
// Format „ISO3|Wert;…“ wie in sources.js. Quellen und Stand stehen in tools/build-lists-2.js an der jeweiligen Liste.

// UN Tourism, internationale Touristenankünfte 2024 (Mio.), International Tourism Highlights 2025 / Data Dashboard
exports.TOURISM = 'FRA|102.0;ESP|93.8;USA|72.4;CHN|64.9;TUR|60.6;ITA|57.7;MEX|45.0;GBR|41.8;DEU|37.5;JPN|36.9;GRC|36.0;THA|35.5;AUT|31.9;SAU|29.7;PRT|29.0;MYS|25.0;NLD|21.3;IND|20.6;CAN|19.9;POL|19.7';
// UN World Population Prospects 2024, Lebenserwartung bei Geburt 2026 (Jahre, beide Geschlechter)
exports.LIFE = 'MCO|86.73;SMR|86.03;JPN|85.15;KOR|84.64;AND|84.46;CHE|84.37;AUS|84.34;ITA|84.18;SGP|84.13;ESP|84.08;LIE|84.06;MLT|83.78;NOR|83.76;SWE|83.73;FRA|83.70;VAT|83.41;ARE|83.39;ISL|83.30;CAN|83.05;IRL|82.92';
// UNDP Human Development Report 2025, HDI 2023 (ohne Hongkong)
exports.HDI = 'ISL|0.972;NOR|0.970;CHE|0.970;DNK|0.962;DEU|0.959;SWE|0.959;AUS|0.958;NLD|0.955;BEL|0.951;IRL|0.949;FIN|0.948;SGP|0.946;GBR|0.946;ARE|0.940;CAN|0.939;LIE|0.938;NZL|0.938;USA|0.938;KOR|0.937;SVN|0.931';
// CIA World Factbook (letzte Ausgabe vor der Einstellung im Februar 2026), Küstenlinie in km
exports.COAST = 'CAN|202080;IDN|54716;RUS|37653;PHL|36289;JPN|29751;AUS|25760;NOR|25148;USA|19924;NZL|15134;CHN|14500;GRC|13676;GBR|12429;MEX|9330;ITA|7600;BRA|7491;DNK|7314;TUR|7200;IND|7000;CHL|6435;FSM|6112;HRV|5835;SLB|5313;PNG|5152;ARG|4989;ISL|4970;ESP|4964;FRA|4853;MDG|4828;MYS|4675;EST|3794;CUB|3735;BHS|3542;VNM|3444;THA|3219;SWE|3218;COL|3208;SOM|3025;MAR|2945;VEN|2800;ZAF|2798;UKR|2782;SAU|2640;VUT|2528;PRK|2495;PAN|2490;MOZ|2470;EGY|2450;IRN|2440;PER|2414;KOR|2413;DEU|2389;ECU|2237;ERI|2234;OMN|2092;MMR|1930;YEM|1906;PRT|1793;HTI|1771;LBY|1770;AGO|1600;NAM|1572;PLW|1519;IRL|1448;TZA|1424;LKA|1340;ARE|1318;CRI|1290;DOM|1288;FIN|1250;TUN|1148;KIR|1143;FJI|1129;PAK|1046;JAM|1022;DZA|998;CPV|965;NIC|910;GAB|885;SDN|853;NGA|853;HND|823;MRT|754;TLS|706;URY|660;CYP|648;MDV|644;BGD|580;LBR|579;QAT|563;GHA|539;KEN|536;SEN|531;CIV|515;KWT|499;LVA|498;SYC|491;GUY|459;NLD|451;KHM|443;POL|440;TON|419;WSM|403;SLE|402;CMR|402;GTM|400;SUR|386;BLZ|386;MHL|370;TTO|362;ALB|362;BGR|354;GNB|350;COM|340;GIN|320;DJI|314;GEO|310;SLV|307;GNQ|296;MNE|293;ISR|273;ROU|225;LBN|225;STP|209;MLT|196;SYR|193;SGP|193;MUS|177;COG|169;BRN|161;BHR|161;LCA|158;ATG|153;DMA|148;KNA|135;GRD|121;BEN|121;BRB|97;LTU|90;VCT|84;GMB|80;BEL|66;IRQ|58;TGO|56;SVN|46;COD|37;NRU|30;JOR|26;TUV|24;BIH|20;MCO|4';
// CIA World Factbook, Flughäfen und Landeplätze 2025 (alle, auch unbefestigte)
exports.AIRPORTS = 'USA|16116;BRA|5297;AUS|2257;MEX|1580;CAN|1459;FRA|1218;GBR|1057;RUS|905;DEU|840;ARG|764;COL|661;ITA|655;ZAF|573;PNG|569;IDN|556;CHN|552;VEN|509;CHL|379;KEN|368;ESP|365;POL|318;ECU|317;IND|315;JPN|280;COD|273;NAM|259;PHL|256;CZE|252;TZA|206;SWE|206;NZL|206;BOL|201;IRN|177;PER|174;UKR|152;NOR|146;ZWE|144;KAZ|132;CRI|132;HND|129;PRT|128;BWA|122;ZMB|120;CUB|120;PAK|117;TUR|116;SVK|116;HUN|109;BGR|107;AGO|107;THA|105;ROU|103;DNK|102;MYS|100;IRL|100;FIN|98;DZA|95;MDG|93;MOZ|92;KOR|92;SAU|90;SSD|89;PRY|83;ISL|82;GRC|82;PRK|81;PAN|77;LBY|75;UZB|74;MMR|74;IRQ|73;EGY|73;AFG|68;CHE|66;URY|65;LTU|64;AUT|62;GTM|58;ETH|58;COG|56;SUR|55;LVA|55;GUY|55;BHS|54;NPL|51;NGA|50;BFA|49;MAR|48;BEL|48;SRB|46;BLR|46;SDN|45;HRV|45;TCD|44;NLD|44;CAF|43;SYR|42;SVN|42;GAB|42;ARE|42;SOM|40;ISR|40;UGA|39;NIC|39;YEM|37;OMN|37;MNG|37;CMR|37;VNM|36;SLB|36;LSO|34;EST|34;MHL|33;DOM|32;AZE|32;VUT|31;MLI|30;CIV|29;KGZ|28;SLV|27;MWI|27;BLZ|27;NER|26;FJI|26;MRT|25;TKM|23;KIR|21;GEO|21;SEN|20;MDV|20;LAO|20;JAM|20;BIH|20;TJK|19;LBR|19;LKA|18;JOR|18;HTI|17;BGD|17;SYC|16;SWZ|16;GIN|16;TUN|14;CYP|14;MKD|13;KHM|12;TLS|11;GHA|11;ERI|11;ARM|11;MDA|10;DJI|10;CPV|10;BEN|10;SGP|9;SLE|8;RWA|8;QAT|8;LBN|8;TGO|7;GNQ|7;GNB|7;FSM|7;TON|6;KWT|6;BDI|6;VCT|5;MUS|5;MNE|5;WSM|4;BTN|4;ATG|4;TTO|3;PLW|3;LUX|3;COM|3;BHR|3;ALB|3;STP|2;LCA|2;KNA|2;GRD|2;DMA|2;BRN|2;TUV|1;SMR|1;NRU|1;MLT|1;GMB|1;BRB|1';
// World Gold Council, World Official Gold Holdings (IFS), Stand 5. Mai 2026, Tonnen; ohne IWF und EZB
exports.GOLD = 'USA|8133.5;DEU|3350.3;ITA|2451.8;FRA|2437.0;CHN|2313.4;RUS|2304.7;CHE|1039.9;IND|880.5;JPN|845.9;NLD|612.5;POL|581.6;TUR|534.8;UZB|415.5;PRT|382.7;KAZ|353.5;SAU|323.1;GBR|310.3;LBN|286.8;ESP|281.6;AUT|280.0';
// EIA (Oil & Gas Journal), nachgewiesene Erdölreserven 1.1.2021, Mrd. Barrel – über CIA World Factbook
exports.OIL = 'VEN|303.806;SAU|258.6;IRN|208.6;CAN|170.3;IRQ|145.019;KWT|101.5;ARE|97.8;RUS|80;LBY|48.363;USA|38.212;NGA|36.89;KAZ|30;CHN|26.023;QAT|25.244;BRA|12.715;DZA|12.2;ECU|8.273;NOR|8.122;AGO|7.783;AZE|7;MEX|5.786;OMN|5.373;IND|4.605;VNM|4.4;SSD|3.75;MYS|3.6;EGY|3.3;YEM|3;COG|2.882;UGA|2.5;SYR|2.5;GBR|2.5;ARG|2.483;IDN|2.48;AUS|2.446;COL|2.036;GAB|2;TCD|1.5;SDN|1.25;GNQ|1.1;BRN|1.1;PER|0.8589;GHA|0.66;TKM|0.6;ROU|0.6;UZB|0.594;PAK|0.54;ITA|0.4979;DNK|0.441;TUN|0.425;UKR|0.395;TUR|0.366;THA|0.2527;TTO|0.243;BOL|0.2409;CMR|0.2;BLR|0.198;BHR|0.1865;COD|0.18;PNG|0.1597;NER|0.15;ESP|0.15;CHL|0.15;ALB|0.15;MMR|0.139;PHL|0.1385;NLD|0.1377;CUB|0.124;DEU|0.1152;POL|0.113;CIV|0.1;SUR|0.089;GTM|0.0861;SRB|0.0775;HRV|0.071;FRA|0.0617;JPN|0.0441;NZL|0.041;KGZ|0.04;AUT|0.0352;GEO|0.035;BGD|0.028;MRT|0.02;ZAF|0.015;CZE|0.015;BGR|0.015;ISR|0.0127;HUN|0.0121;TJK|0.012;LTU|0.012;GRC|0.01;SVK|0.009;BEN|0.008;BLZ|0.0067;BRB|0.002;JOR|0.001;MAR|0.0007;ETH|0.0004';
// EIA, nachgewiesene Erdgasreserven 1.1.2021, Billionen m³ – über CIA World Factbook
exports.GAS = 'RUS|47.805;IRN|33.987;QAT|23.861;USA|13.402;TKM|11.327;SAU|9.423;CHN|6.654;ARE|6.091;NGA|5.761;VEN|5.674;DZA|4.504;IRQ|3.729;AUS|3.228;MOZ|2.832;KAZ|2.407;CAN|2.067;UZB|1.841;KWT|1.784;EGY|1.784;AZE|1.699;NOR|1.544;LBY|1.505;IDN|1.408;IND|1.381;MYS|1.189;UKR|1.104;VNM|0.6994;OMN|0.6513;MMR|0.6371;PAK|0.5922;YEM|0.4786;ARG|0.3965;BRA|0.364;AGO|0.343;BOL|0.303;PER|0.3002;TTO|0.2981;COG|0.284;BRN|0.2605;SYR|0.2407;PNG|0.1831;GBR|0.1807;MEX|0.1803;ISR|0.176;GNQ|0.139;THA|0.1382;CMR|0.1351;NLD|0.1326;BGD|0.1263;ROU|0.1055;PHL|0.0985;CHL|0.098;POL|0.0915;COL|0.0878;SDN|0.085;BHR|0.0814;CUB|0.0708;TUN|0.0651;NAM|0.0623;RWA|0.0566;AFG|0.0496;SRB|0.0481;ITA|0.0458;NZL|0.0311;DNK|0.0295;MRT|0.0283;CIV|0.0283;GAB|0.026;HRV|0.0249;ETH|0.0249;DEU|0.0234;GHA|0.0227;JPN|0.0209;UGA|0.0142;SVK|0.0142;ECU|0.0109;IRL|0.0099;GEO|0.0085;FRA|0.0078;KOR|0.0071;TZA|0.0065;JOR|0.006;TJK|0.0057;SOM|0.0057;KGZ|0.0057;BGR|0.0057;ALB|0.0057;AUT|0.005;CZE|0.004;TUR|0.0038;HUN|0.0037;BLR|0.0028;ESP|0.0025;MAR|0.0014;BEN|0.0011;GRC|0.001;COD|0.001;BRB|0.0001';

// Flaggenfarben je Staat: r Rot (inkl. Weinrot), b Blau, g Grün, y Gelb (inkl. Gold, Orange-Gelb), o Orange, w Weiß, k Schwarz,
// s Grau/Silber, n Braun, v Violett. Ermittelt durch Rasterung zweier unabhängiger SVG-Sätze (flag-icons, country-flags/Wikimedia),
// Farbe zählt ab 0,15 % der Fläche in beiden Sätzen; Bürgerflagge statt Staatsflagge mit Wappen; Einzelentscheidungen in build-lists-2.js.
exports.FLAGS = 'AFG:grkw;AGO:yrk;ALB:rk;AND:byr;ARE:grkw;ARG:bnyw;ARM:bor;ATG:byrkw;AUS:brw;AUT:rw;AZE:bgrw;BDI:grw;BEL:yrk;BEN:ygr;BFA:ygr;BGD:gr;BGR:grw;BHR:rw;BHS:byk;BIH:byw;BLR:grw;BLZ:bysgorkw;BOL:ygr;BRA:bygw;BRB:byk;BRN:yrkw;BTN:nysow;BWA:bkw;CAF:bygrw;CAN:rw;CHE:rw;CHL:brw;CHN:yr;CIV:gow;CMR:ygr;COD:byr;COG:ygr;COL:byr;COM:bygrw;CPV:byrw;CRI:brw;CUB:brw;CYP:gow;CZE:brw;DEU:yrk;DJI:bgrw;DMA:ygrkvw;DNK:rw;DOM:bgrw;DZA:grw;ECU:byr;EGY:yrkw;ERI:bygr;ESP:yr;EST:bkw;ETH:bygr;FIN:bw;FJI:bygrkw;FRA:brw;FSM:bw;GAB:byg;GBR:brw;GEO:rw;GHA:ygrk;GIN:ygr;GMB:bgrw;GNB:ygrk;GNQ:bygrkw;GRC:bw;GRD:ygr;GTM:bw;GUY:ygrkw;HND:bw;HRV:byrw;HTI:br;HUN:grw;IDN:rw;IND:bgow;IRL:gow;IRN:grw;IRQ:grkw;ISL:brw;ISR:bw;ITA:grw;JAM:ygk;JOR:grkw;JPN:rw;KAZ:by;KEN:grkw;KGZ:yr;KHM:brkw;KIR:byrw;KNA:ygrkw;KOR:brkw;KWT:grkw;LAO:brw;LBN:grw;LBR:brw;LBY:grkw;LCA:bykw;LIE:byrk;LKA:ygork;LSO:bgkw;LTU:ygr;LUX:brw;LVA:rw;MAR:gr;MCO:rw;MDA:bygork;MDG:grw;MDV:grw;MEX:nygorkw;MHL:bow;MKD:yr;MLI:ygr;MLT:srw;MMR:ygrw;MNE:bygor;MNG:byr;MOZ:ygrkw;MRT:ygr;MUS:bygr;MWI:grk;MYS:byrw;NAM:bygrw;NER:gow;NGA:gw;NIC:bygw;NLD:brw;NOR:brw;NPL:brw;NRU:byw;NZL:brw;OMN:grw;PAK:gw;PAN:brw;PER:rw;PHL:byrw;PLW:by;PNG:yrkw;POL:rw;PRK:brw;PRT:bygrkw;PRY:bgrkw;QAT:rw;ROU:byr;RUS:brw;RWA:byg;SAU:gw;SDN:grkw;SEN:ygr;SGP:rw;SLB:bygw;SLE:bgw;SLV:byw;SMR:bw;SOM:bw;SRB:brw;SSD:bygrkw;STP:ygrk;SUR:ygrw;SVK:brw;SVN:byrw;SWE:by;SWZ:byrkw;SYC:bygrw;SYR:grkw;TCD:byr;TGO:ygrw;THA:brw;TJK:ygrw;TKM:ysgrw;TLS:yrkw;TON:rw;TTO:rkw;TUN:rw;TUR:rw;TUV:byrw;TZA:bygk;UGA:ysrkw;UKR:by;URY:byw;USA:brw;UZB:bgrw;VAT:ysrkw;VCT:byg;VEN:byrw;VNM:yr;VUT:ygrk;WSM:brw;YEM:rkw;ZAF:bygrkw;ZMB:gork;ZWE:ygrkw';

// Ozean-Anrainer: A Atlantik, P Pazifik, I Indischer Ozean (Regeln in build-lists-2.js)
exports.OCEANS = 'AGO:A;ARE:I;ARG:A;ATG:A;AUS:PI;BEL:A;BEN:A;BGD:I;BHS:A;BLZ:A;BRA:A;BRB:A;BRN:P;CAN:AP;CHL:AP;CHN:P;CIV:A;CMR:A;COD:A;COG:A;COL:AP;COM:I;CPV:A;CRI:AP;CUB:A;DEU:A;DJI:I;DMA:A;DNK:A;DOM:A;ECU:P;ESP:A;FJI:P;FRA:API;FSM:P;GAB:A;GBR:A;GHA:A;GIN:A;GMB:A;GNB:A;GNQ:A;GRD:A;GTM:AP;GUY:A;HND:AP;HTI:A;IDN:PI;IND:I;IRL:A;IRN:I;ISL:A;JAM:A;JPN:P;KEN:I;KHM:P;KIR:P;KNA:A;KOR:P;LBR:A;LCA:A;LKA:I;MAR:A;MDG:I;MDV:I;MEX:AP;MHL:P;MMR:I;MOZ:I;MRT:A;MUS:I;MYS:PI;NAM:A;NGA:A;NIC:AP;NLD:A;NOR:A;NRU:P;NZL:P;OMN:I;PAK:I;PAN:AP;PER:P;PHL:P;PLW:P;PNG:P;PRK:P;PRT:A;RUS:P;SEN:A;SGP:P;SLB:P;SLE:A;SLV:P;SOM:I;STP:A;SUR:A;SWE:A;SYC:I;TGO:A;THA:PI;TLS:I;TON:P;TTO:A;TUV:P;TZA:I;URY:A;USA:AP;VCT:A;VEN:A;VNM:P;VUT:P;WSM:P;YEM:I;ZAF:AI';

// Staaten mit bestätigtem Vulkanausbruch seit 1900 (Smithsonian GVP, Volcanoes of the World 4.6.7): Vulkan für den Joker | letzter Ausbruch im Datensatz
exports.VOLCANO = 'ARG:Copahue (an der Grenze zu Chile)|2016;AUS:Big Ben auf Heard Island|2017;BOL:Irruputuncu (an der Grenze zu Chile)|1995;CMR:einen über 4.000 m hohen Vulkan nahe dem Golf von Guinea|2000;CPV:Fogo|2015;CHL:Villarrica|2018;CHN:die Kunlun-Vulkangruppe in Tibet|1951;COL:Nevado del Ruiz|2017;COM:Karthala|2007;CRI:Arenal|2010;COD:Nyiragongo|2018;RWA:Visoke (an der Grenze zur DR Kongo)|1957;DJI:Ardoukoba|1978;DMA:Morne Watt|1997;ECU:Cotopaxi|2016;SLV:Izalco|1966;ERI:Nabro|2012;ETH:Erta Ale|2018;FRA:Piton de la Fournaise auf Réunion|2016;GRC:Santorin|1950;GRD:Kick ’em Jenny (unterseeisch)|2017;GTM:Fuego|2018;ISL:Eyjafjallajökull|2015;IND:Barren Island (Andamanen)|2017;IDN:Krakatau|2018;ITA:Ätna|2018;JPN:Sakurajima|2018;KEN:The Barrier|1921;MEX:Popocatépetl|2018;NZL:Ruapehu|2016;NIC:Masaya|2018;NOR:Beerenberg auf Jan Mayen|1985;PNG:Rabaul|2018;PER:Ubinas|2018;PHL:Pinatubo|2017;PRT:Capelinhos auf Faial (Azoren)|2000;RUS:Kljutschewskaja Sopka|2018;VCT:La Soufrière|1979;WSM:Savaiʻi (Ausbruch 1905–1911)|1911;SLB:Kavachi|2017;ZAF:Marion Island|2004;ESP:La Palma (Kanaren)|2012;TZA:Ol Doinyo Lengai|2014;TON:Hunga Tonga-Hunga Haʻapai|2015;VUT:Yasur|2018;VNM:Île des Cendres (unterseeisch)|1923;YEM:Jebel at-Tair|2013;USA:Kīlauea|2018';

// UN World Urbanization Prospects 2025, größte Städte 2025 (Mio.): Name|Aliase(,)|Land ISO3|Hauptstadt 1/0|Lage am Meer 1/0|Fluss
exports.CITIES = [
  ['Jakarta', 'Djakarta,Dschakarta', 'IDN', 1, 1, '', 41.91], ['Dhaka', 'Dakka,Dacca', 'BGD', 1, 0, 'Buriganga', 36.59], ['Tokio', 'Tokyo,Tōkyō', 'JPN', 1, 1, '', 33.41],
  ['Neu-Delhi', 'Delhi,New Delhi,Neu Delhi,Dehli', 'IND', 1, 0, 'Yamuna', 30.22], ['Shanghai', 'Schanghai', 'CHN', 0, 1, 'Jangtse (Mündung)', 29.56],
  ['Guangzhou', 'Kanton,Canton,Guangdong', 'CHN', 0, 0, 'Perlfluss', 27.56], ['Kairo', 'Cairo,Al-Qahira', 'EGY', 1, 0, 'Nil', 25.57], ['Manila', 'Metro Manila', 'PHL', 1, 1, '', 24.74],
  ['Kalkutta', 'Kolkata,Calcutta', 'IND', 0, 0, 'Hugli', 22.55], ['Seoul', 'Söul', 'KOR', 1, 0, 'Han', 22.49], ['Karatschi', 'Karachi,Karatchi', 'PAK', 0, 1, '', 21.42],
  ['Mumbai', 'Bombay', 'IND', 0, 1, '', 20.20], ['São Paulo', 'Sao Paulo,Sankt Paul', 'BRA', 0, 0, '', 18.95], ['Bangkok', 'Krung Thep', 'THA', 1, 0, 'Chao Phraya', 18.18],
  ['Mexiko-Stadt', 'Mexico City,Mexiko Stadt,Ciudad de México,Mexico-Stadt', 'MEX', 1, 0, '', 17.73], ['Peking', 'Beijing,Peking City', 'CHN', 1, 0, '', 17.01],
  ['Lahore', 'Lahor', 'PAK', 0, 0, 'Ravi', 15.16], ['Istanbul', 'Constantinopel,Konstantinopel', 'TUR', 0, 1, '', 15.01], ['Moskau', 'Moscow,Moskva', 'RUS', 1, 0, 'Moskwa', 14.52],
  ['Ho-Chi-Minh-Stadt', 'Saigon,Ho Chi Minh City,Ho-Chi-Minh,Ho Chi Minh Stadt', 'VNM', 0, 0, 'Saigon-Fluss', 14.05], ['Buenos Aires', '', 'ARG', 1, 1, 'Río de la Plata', 14.02],
  ['New York', 'New York City,NYC,Neu York', 'USA', 0, 1, 'Hudson', 13.92], ['Shenzhen', 'Schenzhen', 'CHN', 0, 1, '', 13.88], ['Bengaluru', 'Bangalore', 'IND', 0, 0, '', 13.19],
  ['Osaka', 'Ōsaka', 'JPN', 0, 1, '', 12.96], ['Lagos', '', 'NGA', 0, 1, '', 12.79], ['Los Angeles', 'LA', 'USA', 0, 1, '', 12.74], ['Luanda', '', 'AGO', 1, 1, '', 11.37],
  ['Chennai', 'Madras', 'IND', 0, 1, '', 11.15], ['Kinshasa', 'Léopoldville', 'COD', 1, 0, 'Kongo', 10.94], ['Bogotá', 'Bogota,Santa Fe de Bogotá', 'COL', 1, 0, '', 10.62],
  ['Lima', '', 'PER', 1, 1, '', 10.58], ['London', 'Londres', 'GBR', 1, 0, 'Themse', 10.42], ['Hajipur', '', 'IND', 0, 0, 'Ganges', 9.94], ['Rio de Janeiro', 'Rio', 'BRA', 0, 1, '', 9.50],
  ['Paris', '', 'FRA', 1, 0, 'Seine', 9.38], ['Hyderabad', 'Haidarabad', 'IND', 0, 0, '', 9.19], ['Teheran', 'Tehran,Tehrān', 'IRN', 1, 0, '', 9.17], ['Taipeh', 'Taipei,Taibei', 'TWN', 1, 0, 'Tamsui', 9.14],
  ['Bandung', '', 'IDN', 0, 0, '', 8.91], ['Kuala Lumpur', 'KL', 'MYS', 1, 0, '', 8.44], ['Daressalam', 'Dar es Salaam,Dar-es-Salaam', 'TZA', 0, 1, '', 7.80],
  ['Suzhou', 'Sutschou', 'CHN', 0, 0, '', 7.73], ['Ahmedabad', 'Ahmadabad', 'IND', 0, 0, 'Sabarmati', 7.63], ['Hangzhou', 'Hangtschou', 'CHN', 0, 0, 'Qiantang', 7.50],
  ['Wuhan', '', 'CHN', 0, 0, 'Jangtse', 7.36], ['Tianjin', 'Tientsin', 'CHN', 0, 0, 'Hai He', 7.29], ['Alexandria', 'Al-Iskandariyya', 'EGY', 0, 1, '', 7.27],
  ['Nagoya', '', 'JPN', 0, 1, '', 7.15], ['Johannesburg', 'Joburg,Jo’burg,Egoli', 'ZAF', 0, 0, '', 7.08]
];

// Champions-League-Finalisten 1956–2026 (UEFA): Name|Aliase|Land|Stadt|Siege-Jahre|Finalniederlagen-Jahre
exports.CL = [
  ['Real Madrid', 'Real,Real Madrid CF', 'Spanien', 'Madrid', '1956,1957,1958,1959,1960,1966,1998,2000,2002,2014,2016,2017,2018,2022,2024', '1962,1964,1981'],
  ['AC Mailand', 'Milan,AC Milan,AC Mailand,Mailand AC', 'Italien', 'Mailand', '1963,1969,1989,1990,1994,2003,2007', '1958,1993,1995,2005'],
  ['FC Bayern München', 'Bayern,Bayern München,FC Bayern,Bayern Munich', 'Deutschland', 'München', '1974,1975,1976,2001,2013,2020', '1982,1987,1999,2010,2012'],
  ['FC Liverpool', 'Liverpool,Liverpool FC', 'England', 'Liverpool', '1977,1978,1981,1984,2005,2019', '1985,2007,2018,2022'],
  ['FC Barcelona', 'Barcelona,Barca,Barça', 'Spanien', 'Barcelona', '1992,2006,2009,2011,2015', '1961,1986,1994'],
  ['Ajax Amsterdam', 'Ajax,AFC Ajax', 'Niederlande', 'Amsterdam', '1971,1972,1973,1995', '1969,1996'],
  ['Inter Mailand', 'Inter,Internazionale,Inter Milan,Inter Mailand', 'Italien', 'Mailand', '1964,1965,2010', '1967,1972,2023,2025'],
  ['Manchester United', 'Man United,Man Utd,ManU,Manchester Utd', 'England', 'Manchester', '1968,1999,2008', '2009,2011'],
  ['Juventus Turin', 'Juventus,Juve', 'Italien', 'Turin', '1985,1996', '1973,1983,1997,1998,2003,2015,2017'],
  ['Benfica Lissabon', 'Benfica,SL Benfica', 'Portugal', 'Lissabon', '1961,1962', '1963,1965,1968,1988,1990'],
  ['FC Chelsea', 'Chelsea,Chelsea FC', 'England', 'London', '2012,2021', '2008'],
  ['Paris Saint-Germain', 'PSG,Paris SG,Paris St. Germain', 'Frankreich', 'Paris', '2025,2026', '2020'],
  ['Nottingham Forest', 'Forest,Nottingham', 'England', 'Nottingham', '1979,1980', ''],
  ['FC Porto', 'Porto', 'Portugal', 'Porto', '1987,2004', ''],
  ['Borussia Dortmund', 'Dortmund,BVB', 'Deutschland', 'Dortmund', '1997', '2013,2024'],
  ['Celtic Glasgow', 'Celtic,Celtic FC', 'Schottland', 'Glasgow', '1967', '1970'],
  ['Hamburger SV', 'HSV,Hamburg', 'Deutschland', 'Hamburg', '1983', '1980'],
  ['Steaua Bukarest', 'Steaua,FCSB,Steaua București', 'Rumänien', 'Bukarest', '1986', '1989'],
  ['Olympique Marseille', 'Marseille,OM', 'Frankreich', 'Marseille', '1993', '1991'],
  ['Manchester City', 'Man City,City', 'England', 'Manchester', '2023', '2021'],
  ['Feyenoord Rotterdam', 'Feyenoord', 'Niederlande', 'Rotterdam', '1970', ''],
  ['Aston Villa', 'Villa', 'England', 'Birmingham', '1982', ''],
  ['PSV Eindhoven', 'PSV,Eindhoven', 'Niederlande', 'Eindhoven', '1988', ''],
  ['Roter Stern Belgrad', 'Roter Stern,Red Star,Crvena Zvezda,Red Star Belgrade', 'Serbien (damals Jugoslawien)', 'Belgrad', '1991', ''],
  ['Atlético Madrid', 'Atletico Madrid,Atlético,Atletico', 'Spanien', 'Madrid', '', '1974,2014,2016'],
  ['Stade de Reims', 'Reims', 'Frankreich', 'Reims', '', '1956,1959'],
  ['FC Valencia', 'Valencia,Valencia CF', 'Spanien', 'Valencia', '', '2000,2001'],
  ['FC Arsenal', 'Arsenal,Arsenal London', 'England', 'London', '', '2006,2026'],
  ['AC Florenz', 'Fiorentina,ACF Fiorentina', 'Italien', 'Florenz', '', '1957'],
  ['Eintracht Frankfurt', 'Eintracht,Frankfurt', 'Deutschland', 'Frankfurt am Main', '', '1960'],
  ['Partizan Belgrad', 'Partizan', 'Serbien (damals Jugoslawien)', 'Belgrad', '', '1966'],
  ['Panathinaikos Athen', 'Panathinaikos', 'Griechenland', 'Athen', '', '1971'],
  ['Leeds United', 'Leeds', 'England', 'Leeds', '', '1975'],
  ['AS Saint-Étienne', 'Saint-Etienne,St. Etienne,Saint-Étienne', 'Frankreich', 'Saint-Étienne', '', '1976'],
  ['Borussia Mönchengladbach', 'Gladbach,Mönchengladbach,Borussia M’gladbach', 'Deutschland', 'Mönchengladbach', '', '1977'],
  ['FC Brügge', 'Club Brügge,Club Brugge,Brügge', 'Belgien', 'Brügge', '', '1978'],
  ['Malmö FF', 'Malmö,Malmo', 'Schweden', 'Malmö', '', '1979'],
  ['AS Rom', 'Roma,AS Roma', 'Italien', 'Rom', '', '1984'],
  ['Sampdoria Genua', 'Sampdoria', 'Italien', 'Genua', '', '1992'],
  ['Bayer Leverkusen', 'Leverkusen,Bayer 04', 'Deutschland', 'Leverkusen', '', '2002'],
  ['AS Monaco', 'Monaco,Monaco FC', 'Monaco (französische Liga)', 'Monaco', '', '2004'],
  ['Tottenham Hotspur', 'Tottenham,Spurs', 'England', 'London', '', '2019']
];
