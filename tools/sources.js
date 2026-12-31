// Verifizierte Rohdaten (Stand: November 2026). Namen in Englisch wie in der Quelle;
// build-lists.js ordnet sie den ISO-Codes zu und bricht ab, wenn ein Name nicht zuzuordnen ist.

// UN Statistics Division, Demographic Yearbook 2022 (Gesamtfläche in km²),
// abgerufen über Wikipedia "List of countries and dependencies by area" (Rang 1–195).
exports.UN_AREA = `
Russia|17098246;Canada|9984670;China|9596960;United States|9525067;Brazil|8510346;Australia|7741220;India|3287263;Argentina|2780400;
Kazakhstan|2724910;Algeria|2381741;Democratic Republic of the Congo|2344858;Saudi Arabia|2149690;Mexico|1964375;Indonesia|1904569;Sudan|1878000;
Libya|1759540;Iran|1648195;Mongolia|1564116;Peru|1285216;Chad|1284000;Niger|1267000;Angola|1246700;Mali|1240192;South Africa|1219090;Colombia|1138910;
Ethiopia|1104300;Bolivia|1098581;Mauritania|1030700;Egypt|1001450;Tanzania|947303;Nigeria|923768;Venezuela|912050;Pakistan|882363;Namibia|824292;
Mozambique|799380;Turkey|783562;Chile|756102;Zambia|752612;Myanmar|676578;Afghanistan|652864;South Sudan|644329;France|643801;Somalia|637657;
Central African Republic|622984;Ukraine|603550;Madagascar|587041;Botswana|582000;Kenya|580367;Thailand|513120;Spain|505370;Turkmenistan|488100;
Cameroon|475650;Papua New Guinea|462840;Yemen|455503;Sweden|450295;Uzbekistan|447400;Morocco|446550;Iraq|438317;Paraguay|406752;Zimbabwe|390757;
Norway|386224;Japan|377915;Germany|357581;Republic of the Congo|342000;Finland|338145;Vietnam|331340;Malaysia|330621;Ivory Coast|322462;Poland|312685;
Oman|309500;Italy|302068;Philippines|300000;Ecuador|283561;Burkina Faso|274200;New Zealand|268838;Gabon|267668;Guinea|245857;United Kingdom|244376;
Uganda|241550;Ghana|238537;Romania|238398;Laos|236800;Guyana|214969;Belarus|207600;Kyrgyzstan|199949;Senegal|196712;Syria|185180;Cambodia|181035;
Uruguay|176215;Suriname|163820;Tunisia|163610;Bangladesh|148460;Nepal|147181;Tajikistan|144100;Greece|131957;Nicaragua|130373;North Korea|120538;
Malawi|118484;Eritrea|117600;Benin|114763;Honduras|112492;Liberia|111369;Bulgaria|110879;Cuba|109884;Guatemala|108889;Iceland|103000;South Korea|100432;
Hungary|93025;Portugal|92090;Jordan|89318;Serbia|88499;Azerbaijan|86600;Austria|83878;United Arab Emirates|83600;Czech Republic|78871;Panama|75320;
Sierra Leone|72300;Ireland|70273;Georgia|69700;Sri Lanka|67240;Lithuania|65286;Latvia|64594;Togo|56785;Croatia|56594;Bosnia and Herzegovina|51209;
Costa Rica|51180;Slovakia|49035;Dominican Republic|48670;Estonia|45339;Denmark|42947;Netherlands|41865;Switzerland|41291;Bhutan|38394;Guinea-Bissau|36125;
Moldova|33847;Belgium|30528;Lesotho|30355;Armenia|29743;Solomon Islands|28896;Albania|28748;Equatorial Guinea|28051;Burundi|27834;Haiti|27750;
Rwanda|26338;North Macedonia|25713;Djibouti|23200;Belize|22965;Israel|21937;El Salvador|21041;Slovenia|20273;Fiji|18272;Kuwait|17818;Eswatini|17363;
Timor-Leste|14874;Montenegro|13888;Bahamas|13880;Vanuatu|12189;Qatar|11586;The Gambia|11295;Jamaica|10991;Lebanon|10452;Cyprus|9251;Brunei|5765;
Trinidad and Tobago|5127;Cape Verde|4033;Samoa|2842;Luxembourg|2586;Mauritius|2096;Comoros|1861;São Tomé and Príncipe|964;Kiribati|811;Bahrain|778;
Dominica|750;Tonga|747;Singapore|745;Micronesia|702;Saint Lucia|616;Andorra|468;Palau|459;Seychelles|457;Antigua and Barbuda|442;Barbados|431;
Saint Vincent and the Grenadines|389;Grenada|345;Malta|315;Maldives|300;Saint Kitts and Nevis|261;Marshall Islands|181;Liechtenstein|160;San Marino|61;
Tuvalu|26;Nauru|21;Monaco|2.0;Vatican City|0.44`;

// Wikipedia: List of countries and territories where English is an official language (de jure + de facto, souveräne Staaten)
exports.ENGLISH_DEJURE = 'Bahamas;Barbados;Belize;Botswana;Burundi;Cameroon;Canada;Dominica;Eswatini;Fiji;The Gambia;Ghana;Grenada;Guyana;India;Ireland;Jamaica;Kenya;Kiribati;Lesotho;Liberia;Malawi;Malta;Marshall Islands;Micronesia;Namibia;Nauru;New Zealand;Nigeria;Pakistan;Palau;Papua New Guinea;Philippines;Rwanda;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Seychelles;Sierra Leone;Singapore;Solomon Islands;South Africa;South Sudan;Sudan;Tanzania;Tonga;Trinidad and Tobago;Tuvalu;Uganda;Vanuatu;Zambia;Zimbabwe';
exports.ENGLISH_DEFACTO = 'Antigua and Barbuda;Australia;United Kingdom;United States;Bangladesh;Brunei;Burkina Faso;Eritrea;Israel;Malaysia;Mauritius;Sri Lanka;Timor-Leste;United Arab Emirates';
// Wikipedia: List of countries and territories where French is an official language
exports.FRENCH = 'Benin;Democratic Republic of the Congo;Republic of the Congo;France;Gabon;Guinea;Ivory Coast;Monaco;Senegal;Togo;Belgium;Burundi;Cameroon;Canada;Central African Republic;Chad;Comoros;Djibouti;Equatorial Guinea;Haiti;Luxembourg;Madagascar;Rwanda;Seychelles;Switzerland;Vanuatu';
// Wikipedia: Left- and right-hand traffic (54 Staaten), deckungsgleich mit ADAC
exports.LEFT = 'Antigua and Barbuda;Australia;Bahamas;Bangladesh;Barbados;Bhutan;Botswana;Brunei;Cyprus;Dominica;Eswatini;Fiji;Grenada;Guyana;India;Indonesia;Ireland;Jamaica;Japan;Kenya;Kiribati;Lesotho;Malawi;Malaysia;Maldives;Malta;Mauritius;Mozambique;Namibia;Nauru;Nepal;New Zealand;Pakistan;Papua New Guinea;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Seychelles;Singapore;Solomon Islands;South Africa;Sri Lanka;Suriname;Tanzania;Thailand;Timor-Leste;Tonga;Trinidad and Tobago;Uganda;United Kingdom;Tuvalu;Zambia;Zimbabwe';
// Wikipedia: Landlocked country (44 souveräne Staaten inkl. Vatikanstadt)
exports.LANDLOCKED = 'Afghanistan;Andorra;Armenia;Austria;Azerbaijan;Belarus;Bhutan;Bolivia;Botswana;Burkina Faso;Burundi;Central African Republic;Chad;Czech Republic;Eswatini;Ethiopia;Hungary;Kazakhstan;Kyrgyzstan;Laos;Lesotho;Liechtenstein;Luxembourg;Malawi;Mali;Moldova;Mongolia;Nepal;Niger;North Macedonia;Paraguay;Rwanda;San Marino;Serbia;Slovakia;South Sudan;Switzerland;Tajikistan;Turkmenistan;Uganda;Uzbekistan;Vatican City;Zambia;Zimbabwe';

// Mitgliedschaften für Hinweise (ISO-Codes)
exports.EU = ['AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE'];
exports.OPEC = ['DZA', 'COG', 'GNQ', 'GAB', 'IRN', 'IRQ', 'KWT', 'LBY', 'NGA', 'SAU', 'VEN']; // Stand Nov. 2026: VAE zum 1.5.2026 ausgetreten (AP/ABC News, PBS, Enerdata), Angola 2024
exports.G20 = ['ARG', 'AUS', 'BRA', 'CAN', 'CHN', 'FRA', 'DEU', 'IND', 'IDN', 'ITA', 'JPN', 'MEX', 'RUS', 'SAU', 'ZAF', 'KOR', 'TUR', 'GBR', 'USA'];
exports.YUGO = ['SVN', 'HRV', 'BIH', 'SRB', 'MNE', 'MKD'];
exports.USSR = ['RUS', 'UKR', 'BLR', 'MDA', 'EST', 'LVA', 'LTU', 'GEO', 'ARM', 'AZE', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK'];

// Ausgewählte, gut belegte Fakten zu Geschichte, Kultur, Orten (k = Art). Enthalten nie den Ländernamen.
exports.FACTS = {
  DEU: [['hist', 'Hier fiel 1989 eine berühmte Mauer, ein Jahr später folgte die Wiedervereinigung']],
  AUT: [['hist', 'Von hier aus regierten die Habsburger jahrhundertelang ein Vielvölkerreich'], ['cult', 'Wolfgang Amadeus Mozart wurde hier geboren']],
  CHE: [['pol', 'Seit 1815 dauerhaft neutral'], ['cult', 'Sitz des Internationalen Komitees vom Roten Kreuz']],
  ITA: [['geo', 'Die Umrisse erinnern an einen Stiefel'], ['cult', 'Das Kolosseum steht in seiner Hauptstadt']],
  ESP: [['hist', 'Bis 1975 Diktatur unter Franco'], ['cult', 'Die Sagrada Família ist ein bekanntes Wahrzeichen']],
  PRT: [['hist', 'Seefahrernation: Vasco da Gama fand von hier aus den Seeweg nach Indien']],
  GBR: [['hist', 'Gilt als Mutterland der Industriellen Revolution'], ['cult', 'Stonehenge liegt hier']],
  IRL: [['hist', 'Wurde 1922 als Freistaat vom Vereinigten Königreich unabhängig']],
  NLD: [['geo', 'Große Teile des Landes liegen unter dem Meeresspiegel']],
  BEL: [['pol', 'Beherbergt den Sitz der EU-Kommission und das NATO-Hauptquartier']],
  GRC: [['hist', 'Hier fanden 1896 die ersten Olympischen Spiele der Neuzeit statt']],
  TUR: [['hist', 'Republik seit 1923, Nachfolgestaat des Osmanischen Reiches']],
  RUS: [['geo', 'Erstreckt sich über elf Zeitzonen']],
  POL: [['cult', 'Nikolaus Kopernikus wurde hier geboren']],
  NOR: [['geo', 'Die Fjorde an der Westküste sind weltberühmt']],
  SWE: [['cult', 'Die meisten Nobelpreise werden hier verliehen']],
  FIN: [['geo', 'Wird oft „Land der tausend Seen“ genannt']],
  DNK: [['pol', 'Grönland gehört zu diesem Königreich']],
  ISL: [['geo', 'Liegt auf dem Mittelatlantischen Rücken, bekannt für Vulkane und Geysire']],
  CZE: [['hist', 'Bildete bis Ende 1992 einen gemeinsamen Staat mit seinem östlichen Nachbarn']],
  SVK: [['hist', 'Bildete bis Ende 1992 einen gemeinsamen Staat mit seinem westlichen Nachbarn']],
  HUN: [['geo', 'Der Plattensee (Balaton) liegt hier']],
  HRV: [['cult', 'Die Altstadt von Dubrovnik liegt an seiner Küste']],
  UKR: [['hist', 'Das Kernkraftwerk Tschernobyl liegt hier']],
  CYP: [['hist', 'Die Insel ist seit 1974 geteilt']],
  MLT: [['hist', 'Der Johanniterorden residierte hier bis 1798']],
  LUX: [['pol', 'Das einzige Großherzogtum der Welt']],
  AND: [['pol', 'Einer der beiden Staatschefs ist der französische Präsident']],
  SMR: [['hist', 'Gilt als älteste bestehende Republik der Welt']],
  VAT: [['pol', 'Sitz des Papstes']],
  MCO: [['cult', 'Hier findet ein berühmtes Formel-1-Stadtrennen statt']],
  LIE: [['geo', 'Eines von nur zwei doppelten Binnenländern der Welt']],
  UZB: [['geo', 'Eines von nur zwei doppelten Binnenländern der Welt']],
  EGY: [['cult', 'Die Pyramiden von Gizeh stehen hier']],
  MAR: [['geo', 'Liegt an der Straße von Gibraltar, Spanien gegenüber']],
  ZAF: [['hist', 'Nelson Mandela wurde hier 1994 erster schwarzer Präsident']],
  KEN: [['geo', 'Das Naturschutzgebiet Masai Mara liegt hier']],
  TZA: [['geo', 'Der Kilimandscharo, höchster Berg Afrikas, liegt hier']],
  ETH: [['hist', 'Gilt neben Liberia als einziges afrikanisches Land ohne dauerhafte Kolonialherrschaft']],
  NGA: [['demo', 'Das bevölkerungsreichste Land Afrikas']],
  GHA: [['hist', 'Wurde 1957 als erste Kolonie südlich der Sahara unabhängig']],
  NAM: [['hist', 'War bis 1915 deutsche Kolonie (Deutsch-Südwestafrika)']],
  MDG: [['geo', 'Heimat der Lemuren, die es sonst nirgends in freier Natur gibt']],
  USA: [['hist', 'Erklärte 1776 die Unabhängigkeit']],
  CAN: [['geo', 'Hat die längste Küstenlinie der Welt']],
  MEX: [['hist', 'Hier lag das Zentrum des Aztekenreiches']],
  BRA: [['cult', 'Einziges Land Südamerikas mit Portugiesisch als Amtssprache'], ['geo', 'Der größte Teil des Amazonas-Regenwalds liegt hier']],
  ARG: [['geo', 'Der Aconcagua, höchster Berg Amerikas, liegt hier']],
  PER: [['cult', 'Die Inka-Stadt Machu Picchu liegt hier']],
  CHL: [['geo', 'Erstreckt sich über mehr als 4.000 km von Nord nach Süd']],
  BOL: [['geo', 'Der Salzsee Salar de Uyuni liegt hier']],
  COL: [['geo', 'Einziges Land Südamerikas mit Küsten am Pazifik und an der Karibik']],
  VEN: [['geo', 'Der Salto Ángel, höchster Wasserfall der Welt, liegt hier']],
  CUB: [['hist', 'Seit der Revolution von 1959 sozialistisch regiert']],
  JAM: [['cult', 'Heimat von Bob Marley und Geburtsland des Reggae']],
  CHN: [['cult', 'Die Große Mauer steht hier']],
  JPN: [['geo', 'Der Fuji ist sein höchster Berg']],
  IND: [['cult', 'Das Taj Mahal steht hier']],
  KOR: [['cult', 'Richtete 1988 Olympische Sommerspiele aus']],
  PRK: [['pol', 'Wird seit 1948 von derselben Familie regiert']],
  VNM: [['geo', 'Die Halong-Bucht ist UNESCO-Weltnaturerbe']],
  THA: [['hist', 'Wurde nie von einer europäischen Macht kolonisiert']],
  KHM: [['cult', 'Die Tempelanlage Angkor Wat ist auf der Flagge abgebildet']],
  IDN: [['geo', 'Der größte Inselstaat der Welt']],
  PHL: [['hist', 'Benannt nach einem spanischen König des 16. Jahrhunderts']],
  NPL: [['geo', 'Der Mount Everest liegt auf seiner Grenze']],
  PAK: [['geo', 'Der K2 liegt auf seiner Grenze']],
  SAU: [['cult', 'Mekka und Medina liegen hier']],
  JOR: [['cult', 'Die Felsenstadt Petra liegt hier']],
  ISR: [['geo', 'Grenzt an das Tote Meer, den tiefsten Punkt an Land']],
  IRN: [['hist', 'Hieß international bis 1935 Persien']],
  IRQ: [['hist', 'Hier lag ein Großteil des antiken Mesopotamiens']],
  ARE: [['cult', 'Der Burj Khalifa, das höchste Gebäude der Welt, steht hier']],
  QAT: [['cult', 'Richtete 2022 die Fußball-Weltmeisterschaft aus']],
  AUS: [['geo', 'Das Great Barrier Reef liegt vor seiner Küste']],
  NZL: [['hist', 'Führte 1893 als erstes Land das Frauenwahlrecht ein']],
  MNG: [['hist', 'Kernland des Reiches von Dschingis Khan']],
  KAZ: [['geo', 'Der größte Binnenstaat der Welt']],
  SGP: [['hist', 'Stadtstaat, der sich 1965 von Malaysia trennte']]
};
