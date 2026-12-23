
(function(){
'use strict';
var D=[
["Krepšelis (","Cart ("],["pvz. 2015","e.g. 2015"],["pvz. 6.00","e.g. 6.00"],["pvz. 2","e.g. 2"],
["Vandens motociklas","Jet ski"],["Motociklas","Motorcycle"],["Motoroleris","Scooter"],["Mopedas","Moped"],
["Visi tipai","All types"],["Visos kategorijos","All categories"],["Visi miestai","All cities"],["Visos markės","All brands"],["Visi modeliai","All models"],
["Pirmiausia pasirinkite markę","Select a brand first"],["Kita","Other"],
["Variklis","Engine"],["Pavarų dėžė ir sankaba","Gearbox and clutch"],["Rėmas ir pakaba","Frame and suspension"],["Ratai ir stabdžiai","Wheels and brakes"],["Kėbulas ir plastikai","Bodywork and plastics"],["Elektra","Electrics"],["Išmetimo sistema","Exhaust system"],["Valdymas","Controls"],
["Kraunama…","Loading…"],["Kraunama...","Loading..."],["Pardavėjas nerastas.","Seller not found."],["Parduotuvė / laužynas","Shop / scrapyard"],["Privatus pardavėjas","Private seller"],["Pardavėjas","Seller"],
["Šiuo metu aktyvių skelbimų nėra.","There are no active listings right now."],
["Nepavyko įkelti skelbimų. Bandykite dar kartą.","Could not load listings. Please try again."],["Be kodo","No code"],
["Pagal šiuos kriterijus skelbimų nerasta. Pabandykite pašalinti kurį nors filtrą arba būkite pirmas, kuris įkels skelbimą.","No listings match these criteria. Try removing a filter, or be the first to post a listing."],
["Skelbimas nerastas","Listing not found"],["Uždaryti","Close"],["Tinka šiems modeliams","Fits these models"],["Pirkti","Buy"],["Į krepšelį","Add to cart"],["Siūlyti kainą","Make an offer"],["Rašyti pardavėjui","Message seller"],
["♥ Mėgstamiausiuose","♥ In favourites"],["♡ Į mėgstamiausius","♡ Add to favourites"],["Krepšelyje ✓","In cart ✓"],
["Telefono numeris rodomas tik prisijungusiems.","The phone number is shown to logged-in users only."],["Nepavyko gauti telefono","Could not get the phone number"],
["Pardavėjas telefono nenurodė. Susisiekite kitu būdu.","The seller did not provide a phone number. Please contact them another way."],
["Naujas slaptažodis","New password"],["Slaptažodis","Password"],["Slaptažodžio atkūrimas","Password recovery"],["Siųsti atkūrimo nuorodą","Send recovery link"],["Išsaugoti slaptažodį","Save password"],
["Per dažnai. Palaukite minutę ir bandykite dar kartą.","Too many requests. Wait a minute and try again."],
["Naujas slaptažodis turi skirtis nuo senojo.","The new password must be different from the old one."],
["Neteisingas el. paštas arba slaptažodis.","Incorrect email or password."],
["Šis el. paštas jau užregistruotas. Pabandykite prisijungti.","This email is already registered. Try logging in."],
["Patvirtinkite el. paštą per laišką, kurį gavote.","Please confirm your email using the message you received."],
["Per daug bandymų. Palaukite kelias minutes.","Too many attempts. Wait a few minutes."],
["Slaptažodis turi būti bent 6 simbolių.","The password must be at least 6 characters."],
["Bent 10 simbolių","At least 10 characters"],["Didžioji raidė (A-Z)","Uppercase letter (A-Z)"],["Mažoji raidė (a-z)","Lowercase letter (a-z)"],["Skaitmuo (0-9)","Digit (0-9)"],["Nėra paprasto žodžio ar sekos","No common word or sequence"],
["Slaptažodis per silpnas. Reikia bent 10 simbolių, didžiosios ir mažosios raidės bei skaitmens.","Password too weak. It needs at least 10 characters, an uppercase letter, a lowercase letter and a digit."],
["Pažymėkite, kad sutinkate su taisyklėmis ir privatumo politika.","Please confirm that you agree to the terms and the privacy policy."],
["Jei šis el. paštas užregistruotas, išsiuntėme slaptažodžio atkūrimo nuorodą. Patikrinkite pašto dėžutę ir šlamšto aplanką.","If this email is registered, we have sent a password recovery link. Check your inbox and spam folder."],
["Slaptažodis pakeistas","Password changed"],["Išsiuntėme patvirtinimo laišką. Paspauskite jame esančią nuorodą, tada prisijunkite.","We have sent a confirmation email. Click the link in it, then log in."],
["Paskyra sukurta","Account created"],["Nepavyko įkelti.","Could not load."],["Nieko nerasta.","Nothing found."],
["Spauskite dar kartą, kad užblokuotumėte","Click again to block"],["Nepavyko pakeisti","Could not change"],["Klientas užblokuotas, jo skelbimai paslėpti","Customer blocked, their listings are hidden"],["Klientas atblokuotas","Customer unblocked"],
["Jūsų paskyra užblokuota. Susisiekite: info@usedmotoparts.eu","Your account is blocked. Contact: info@usedmotoparts.eu"],
["Pasirinkite modelį...","Select a model..."],["Šalinamos nuotraukos...","Removing photos..."],["Nepavyko atidaryti skelbimo","Could not open the listing"],["Redaguoti skelbimą","Edit listing"],["Išsaugoti","Save"],["Naujas skelbimas","New listing"],
["Norėdami įkelti skelbimą, prisijunkite arba užsiregistruokite.","Log in or register to post a listing."],["Skelbimas atnaujintas","Listing updated"],["Skelbimas paskelbtas","Listing published"],["nežinoma klaida","unknown error"],
["Markė","Brand"],["Būklė","Condition"],["Aprašymas","Description"],["Siuntimo kaina","Shipping price"],["Siuntimo dienos","Shipping days"],
["Nepavyko įkelti Excel skaitytuvo","Could not load the Excel reader"],["nėra pavadinimo","no title"],
["neteisingas tipas (Motociklas, Motoroleris, Mopedas, ATV, Vandens motociklas)","invalid type (use: Motociklas, Motoroleris, Mopedas, ATV, Vandens motociklas)"],
["Kitas modelis","Other model"],["markei nėra modelių","no models for this brand"],["neteisinga būklė (Nauja, Gera, Naudota, Dalims)","invalid condition (use: Nauja, Gera, Naudota, Dalims)"],["nėra miesto","no city"],
["siuntimo kaina turi būti 0–500","shipping price must be 0–500"],["siuntimo dienos turi būti sveikas skaičius 1–30","shipping days must be a whole number 1–30"],
["per daug eilučių (daugiausia 200 vienu kartu)","too many rows (max 200 at a time)"],
["(pavyzdys) Variklis CBR600RR","(example) Engine CBR600RR"],["Veikiantis variklis, nuvažiuota 32000 km","Working engine, 32,000 km driven"],
["Skelbimų dar neturite. Spauskite „+ Įkelti skelbimą“.","You have no listings yet. Click “+ Post a listing”."],
["Paslėpta","Hidden"],["Pažymėti parduota","Mark as sold"],["Paslėpti","Hide"],["Vėl rodyti","Show again"],["Spauskite dar kartą, kad ištrintumėte","Click again to delete"],["Nepavyko ištrinti","Could not delete"],["Skelbimas ištrintas","Listing deleted"],
["Norėdami išsaugoti skelbimą, prisijunkite arba užsiregistruokite.","Log in or register to save a listing."],["Nepavyko išsaugoti","Could not save"],
["Mėgstamiausių dar nėra. Skelbime spauskite širdelę.","No favourites yet. Click the heart on a listing."],["Šiuo metu aktyvių mėgstamiausių skelbimų nėra.","There are no active favourite listings right now."],
["Laukia atsakymo","Awaiting reply"],["Atšauktas","Cancelled"],["Šis skelbimas nebeaktyvus.","This listing is no longer active."],
["Savo skelbimui siūlyti kainos negalima.","You cannot make an offer on your own listing."],["Jau turite aktyvų pasiūlymą šiam skelbimui.","You already have an active offer on this listing."],
["Siūloma kaina turi būti mažesnė už skelbimo kainą.","The offered price must be lower than the listing price."],["Prisijunkite iš naujo.","Please log in again."],["Nepavyko išsiųsti pasiūlymo.","Could not send the offer."],
["Norėdami siūlyti kainą, prisijunkite arba užsiregistruokite.","Log in or register to make an offer."],["Pasiūlymas išsiųstas pardavėjui","Offer sent to the seller"],["Atšaukti pasiūlymą","Withdraw offer"],
["gautas pasiūlymas","offer received"],["jūsų pasiūlymas","your offer"],["Per daug žinučių. Palaukite minutę.","Too many messages. Wait a minute."],["Žinutė turi būti 1–1000 simbolių.","The message must be 1–1000 characters."],
["Savo skelbimui rašyti negalima.","You cannot message yourself about your own listing."],["Nepavyko išsiųsti žinutės.","Could not send the message."],["Žinutės","Messages"],["Nepavyko įkelti žinučių.","Could not load messages."],
["Pokalbių dar nėra. Skelbime spauskite „Rašyti pardavėjui“.","No conversations yet. Click “Message seller” on a listing."],["Rašykite žinutę...","Write a message..."],["Žinučių dar nėra.","No messages yet."],
["Norėdami rašyti pardavėjui, prisijunkite arba užsiregistruokite.","Log in or register to message the seller."],["Pvz.: Ar detalė dar parduodama? Ar tinka mano modeliui?","E.g.: Is the part still for sale? Does it fit my model?"],
["Siuntimas: kaina suderinama su pardavėju","Shipping: price to be agreed with the seller"],
["Įdėta į krepšelį","Added to cart"],["Kai kurios prekės nebeaktyvios ir pašalintos iš krepšelio","Some items are no longer active and were removed from the cart"],
["Krepšelis tuščias. Skelbime spauskite „Į krepšelį“.","Your cart is empty. Click “Add to cart” on a listing."],["Norėdami užsakyti, prisijunkite arba užsiregistruokite.","Log in or register to order."],["Savo skelbimų pirkti negalima","You cannot buy your own listings"],
["Paštomatas","Parcel locker"],["Kurjeris į namus","Home courier"],["Atsiėmimas pas pardavėją","Pickup from seller"],["Banko pavedimu","Bank transfer"],["Grynais atsiimant","Cash on pickup"],["Susitarus su pardavėju","By agreement with the seller"],
["Išsiųsta / paruošta atsiėmimui","Shipped / ready for pickup"],["Įvykdytas","Completed"],["Savo skelbimo pirkti negalima.","You cannot buy your own listing."],
["Pardavėjas šios tarnybos nebesiūlo. Pasirinkite kitą.","The seller no longer offers this carrier. Choose another one."],["Jau turite aktyvų užsakymą šiai detalei.","You already have an active order for this part."],
["Įrašykite paštomatą arba adresą.","Enter a parcel locker or an address."],["Nepavyko pateikti užsakymo. Patikrinkite laukus.","Could not place the order. Check the fields."],
["Pristatymo adresas","Delivery address"],["Paštomatas (miestas ir pavadinimas)","Parcel locker (city and name)"],["Gatvė, namo nr., miestas, pašto kodas","Street, house no., city, postcode"],["pvz. Plungė, Maxima","e.g. Plungė, Maxima"],
["Atsiimant pas pardavėją siuntimas nemokamas.","Shipping is free when picking up from the seller."],["Kita / susitarsime su pardavėju","Other / to be agreed with the seller"],["(kainą nustatė pardavėjas).","(price set by the seller)."],
["Nėra galimų siuntimo būdų","No shipping options available"],["Pardavėjas šio gavimo būdo nesiūlo. Pasirinkite kitą gavimo būdą.","The seller does not offer this delivery method. Choose another one."],
["Paštomatas, €","Parcel locker, €"],["Kurjeris, €","Courier, €"],
["Siuntimo kainos išsaugotos","Shipping prices saved"],["Siuntimo kainos išvalytos","Shipping prices cleared"],["Nepavyko išsaugoti. Bandykite dar kartą.","Could not save. Please try again."],
["Norėdami pirkti, prisijunkite arba užsiregistruokite.","Log in or register to buy."],["(priimtas pasiūlymas)","(accepted offer)"],
["Nepavyko pateikti užsakymų. Prekės gali būti nebeaktyvios arba jau užsakytos.","Could not place the orders. The items may be inactive or already ordered."],
["Užsakymas pateiktas. Pardavėjas susisieks su jumis.","Order placed. The seller will contact you."],
["Pirkėjas","Buyer"],["Telefonas","Phone"],["Pažymėti išsiųsta","Mark as shipped"],["Atšaukti","Cancel"],["Pažymėti įvykdyta","Mark as completed"],["Grąžinti pinigus","Refund"],["Atšaukti užsakymą","Cancel order"],["Gavau detalę","I received the part"],
["Noriu grąžinti (14 d.)","I want to return it (14 days)"],["Rodyti pardavėjo telefoną","Show seller phone"],["Apmokėta internetu ✓","Paid online ✓"],["Grąžinimas","Return"],["Pirkėjas prašo grąžinti detalę","The buyer requests to return the part"],["Žinutė","Message"],
["Nepavyko įkelti užsakymų.","Could not load orders."],["Pasiūlymų dar nėra. Skelbime spauskite „Siūlyti kainą“.","No offers yet. Click “Make an offer” on a listing."],["Nepavyko pradėti apmokėjimo","Could not start the payment"],
["Trumpai nurodykite grąžinimo priežastį (neprivaloma). Detalė turi būti neįmontuota, tokios pat būklės ir tvarkingoje pakuotėje.","Briefly state the reason for the return (optional). The part must be unmounted, in the same condition and in tidy packaging."],
["Prašymas išsiųstas pardavėjui. Susisiekite su juo dėl detalės siuntimo.","Request sent to the seller. Contact them about shipping the part back."],["Grąžinimo laikas (14 dienų) pasibaigė.","The return period (14 days) has ended."],["Prašymas jau išsiųstas.","The request has already been sent."],["Nepavyko išsiųsti prašymo.","Could not send the request."],
["Grąžinti pinigus pirkėjui? Užsakymas bus atšauktas.","Refund the buyer? The order will be cancelled."],["Pinigai grąžinti pirkėjui","Money refunded to the buyer"],["Pinigai jau grąžinti","Already refunded"],["Nepavyko grąžinti pinigų","Could not refund the money"],
["Telefono nėra.","No phone number."],["Skelbimas nebeaktyvus","Listing is no longer active"],["Spauskite dar kartą","Click again"],["Nepavyko pakeisti būsenos","Could not change the status"],
["Pardavėjas dar negali priimti mokėjimų internetu.","The seller cannot accept online payments yet."],["Pirmiausia užsakymą turi patvirtinti pardavėjas.","The order must be confirmed by the seller first."],["Užsakymas jau apmokėtas.","The order is already paid."],
["Suma per maža apmokėjimui internetu (min. 0,50 €).","The amount is too small for online payment (min. €0.50)."],["Mokėjimų paskyra jau paruošta","Payment account is already set up"],["Nepavyko atidaryti Stripe. Bandykite dar kartą.","Could not open Stripe. Please try again."],
["Apmokėjimas nutrauktas","Payment cancelled"],["Prisijunkite, kad matytumėte būseną","Log in to see the status"],["Apmokėjimas gautas. Ačiū!","Payment received. Thank you!"],["Apmokėjimas dar nepatvirtintas","Payment not confirmed yet"],
["Mokėjimų paskyra paruošta. Galite gauti apmokėjimus.","Payment account is ready. You can receive payments."],["Registracija dar nebaigta. Spauskite „Gauti mokėjimus“ ir tęskite.","Registration is not finished. Click “Receive payments” and continue."],
["Įveskite naują slaptažodį.","Enter a new password."],
["Nepavyko prisijungti prie duomenų bazės. Patikrinkite, ar paleistas SQL failas ir ar config.js raktai teisingi.","Could not connect to the database."],
["Svetainė dar nesukonfigūruota: faile config.js įrašykite savo Supabase adresą ir raktą.","The site is not configured yet."],
["Motodalys","Motodalys"],["♥ Mėgstamiausi","♥ Favourites"],["Užsakymai","Orders"],["Mano skelbimai","My listings"],["Klientai","Customers"],["Prisijungti","Log in"],["Atsijungti","Log out"],["+ Įkelti skelbimą","+ Post a listing"],
["Laužynai ir privatūs pardavėjai","Scrapyards and private sellers"],["Naudotos","Used"],["motociklų","motorcycle"],["ir motorolerių detalės","and scooter parts"],["detalės","parts"],
["Pasirinkite savo transporto priemonę arba įveskite detalės kodą ir raskite tinkamas detales iš laužynų bei privačių pardavėjų.","Choose your vehicle or enter a part code and find the right parts from scrapyards and private sellers."],
["motociklai, motoroleriai, ATV, vandens motociklai","motorcycles, scooters, ATVs, jet skis"],["Apmokėjimas kortele","Card payment"],["saugiai internetu","securely online"],["14 dienų","14 days"],["detalės grąžinimas","part returns"],
["Tipas","Type"],["Modelis","Model"],["Metai","Year"],["Kategorija","Category"],["Detalės kodas arba pavadinimas","Part code or name"],["Ieškoti pagal markę","Search by brand"],["Ieškoti pagal kategoriją","Search by category"],
["Naujausi skelbimai","Latest listings"],["Iki","Up to"],["Visi pardavėjai","All sellers"],["Privatūs asmenys","Private persons"],["Parduotuvės ir laužynai","Shops and scrapyards"],["Naujausi","Newest"],["Pigiausi","Cheapest"],["Brangiausi","Most expensive"],["Rodyti daugiau","Show more"],
["Apie Motodalys","About Motodalys"],
["Motodalys yra naudotų motociklų, motorolerių, mopedų, ATV ir vandens motociklų detalių skelbimų svetainė Lietuvoje. Laužynai, parduotuvės ir privatūs pardavėjai čia kelia detales, o pirkėjai jas randa pagal transporto priemonės markę, modelį, kategoriją ar detalės kodą.","Motodalys is a classifieds site for used motorcycle, scooter, moped, ATV and jet ski parts in Lithuania. Scrapyards, shops and private sellers list parts here, and buyers find them by vehicle brand, model, category or part code."],
["Radę detalę, galite parašyti pardavėjui, pasiūlyti kainą, įdėti prekę į krepšelį arba iš karto pateikti užsakymą. Prieš pirkdami pasitikslinkite detalės būklę ir suderinamumą su savo modeliu.","Once you find a part, you can message the seller, make an offer, add it to your cart or order it right away. Before buying, check the condition of the part and that it fits your model."],
["Motodalys · naudotų motociklų, motorolerių, mopedų, ATV ir vandens motociklų detalių skelbimai.","Motodalys · classifieds for used motorcycle, scooter, moped, ATV and jet ski parts."],
["Naudojimo taisyklės","Terms of use"],["Privatumo politika","Privacy policy"],["privatumo politika","privacy policy"],["DUK","FAQ"],["Prisijungimas","Log in"],["Registruotis","Register"],["Registracija","Registration"],
["Vardas arba parduotuvės pavadinimas","Name or shop name"],["El. paštas","Email"],["Rodyti slaptažodį","Show password"],["Pamiršau slaptažodį","Forgot password"],
["Esu bent 18 metų ir sutinku su","I am at least 18 years old and agree to the"],["naudojimo taisyklėmis","terms of use"],["bei susipažinau su","and have read the"],
["1. Nufotografuokite detalę (iki 5 nuotraukų)","1. Photograph the part (up to 5 photos)"],["Pavadinimas","Title"],["Detalės kodas (OEM)","Part code (OEM)"],["Nauja","New"],["Gera","Good"],["Naudota","Used"],["Dalims","For parts"],
["Kaina, €","Price, €"],["Siuntimo kaina, € (0 = nemokamas)","Shipping price, € (0 = free)"],["Išsiunčiu per (darbo dienų)","I ship within (business days)"],["Miestas","City"],["Aš esu","I am"],["Privatus asmuo","Private person"],
["Telefonas (rodomas tik prisijungusiems)","Phone (shown to logged-in users only)"],["Tinka ir kitiems modeliams (neprivaloma)","Also fits other models (optional)"],["Pridėti","Add"],["Paskelbti","Publish"],
["Užsakymas","Order"],["Vardas, pavardė","Full name"],["Gavimo būdas","Delivery method"],["Atsiimsiu pas pardavėją","I will pick up from the seller"],["Kurjerių tarnyba","Courier service"],["Apmokėjimas","Payment"],["Susitarsime su pardavėju","To be agreed with the seller"],["Žinutė pardavėjui (neprivaloma)","Message to the seller (optional)"],
["Detalę galite grąžinti per 14 dienų nuo gavimo (sąlygos taisyklėse), o siuntimą derinate su pardavėju. Kai pardavėjas patvirtins užsakymą, galėsite apmokėti kortele internetu (jei pardavėjas priima mokėjimus per svetainę) arba su pardavėju susitarti kitaip. Prieš pirkdami įsitikinkite, kad detalė tinka jūsų modeliui.","You can return the part within 14 days of receiving it (terms in the rules), and you arrange shipping with the seller. Once the seller confirms the order, you can pay by card online (if the seller accepts payments through the site) or agree otherwise with the seller. Before buying, make sure the part fits your model."],
["Pateikti užsakymą","Place order"],["Krepšelis","Cart"],["Jūsų siūloma kaina, €","Your offered price, €"],
["Pardavėjas gali pasiūlymą priimti arba atmesti. Priėmus pasiūlymą, galėsite pirkti už pasiūlytą kainą.","The seller can accept or decline your offer. If accepted, you can buy at the offered price."],["Siųsti pasiūlymą","Send offer"],
["Mėgstamiausi","Favourites"],["Gauti užsakymai","Received orders"],["Mano pirkimai","My purchases"],["Pasiūlymai","Offers"],["Importuoti iš Excel / CSV","Import from Excel / CSV"],["Gauti mokėjimus (Stripe)","Receive payments (Stripe)"],["Mano siuntimo kainos","My shipping prices"],["Siuntimo kainos","Shipping prices"],
["Įrašykite kainą eurais, kurią pirkėjas moka už siuntimą kiekviena tarnyba: pirmas laukelis paštomatui, antras kurjeriui į namus. Tuščias laukelis reiškia, kad to būdo nesiūlote.","Enter the price in euros that the buyer pays for shipping with each carrier: the first box for a parcel locker, the second for home courier. An empty box means you do not offer that option."],
["Importuoti skelbimus","Import listings"],["Daugiausia 200 skelbimų vienu kartu. Privalomi stulpeliai: Pavadinimas, Tipas, Markė, Kategorija, Kaina, Miestas.","Up to 200 listings at a time. Required columns: Pavadinimas (title), Tipas (type), Markė (brand), Kategorija (category), Kaina (price), Miestas (city)."],
["1. Atsisiųsti šabloną (CSV)","1. Download the template (CSV)"],["2. Užpildytas failas (.xlsx arba .csv)","2. Completed file (.xlsx or .csv)"],
["3. Nuotraukos (nebūtina): pasirinkite visas iš aplanko, o stulpelyje „Nuotraukos“ įrašykite failų pavadinimus","3. Photos (optional): select all from the folder and write the file names in the “Nuotraukos” column"],
["Importuoti","Import"],["Detalių paieška","Part search"],["pvz. amortizatorius arba 5VY","e.g. shock absorber or 5VY"],["Pardavėjo tipas","Seller type"],["Rikiavimas","Sort by"],["Teisinė informacija","Legal information"],["Skelbimas","Listing"],["pvz. Priekinis amortizatorius","e.g. Front shock absorber"],
["Ieškoti pagal vardą, el. paštą, telefoną ar miestą","Search by name, email, phone or city"],["Ieškoti klientų","Search customers"],
["Silpnas","Weak"],["Stiprus","Strong"],["Tinkamas","Suitable"],["Prisijungta","Logged in"],["Privatus","Private"],["Atblokuoti","Unblock"],["Blokuoti","Block"],["Pašalinti","Remove"],["Pašalinti nuotrauką","Remove photo"],["Kodas","Code"],["Kaina","Price"],["Nuotraukos","Photos"],
["Aktyvus","Active"],["Parduota","Sold"],["Priimtas","Accepted"],["Atmestas","Declined"],["Priimti","Accept"],["Atmesti","Decline"],["Atsisakyti","Decline"],["Pokalbis","Chat"],["Atidaryti skelbimą","Open listing"],["Naujas","New"],["Patvirtintas","Confirmed"],["Patvirtinti","Confirm"],["Atnaujinta","Updated"],["Atsijungta","Logged out"],
["Šalis","Country"],["Redaguoti","Edit"],["Ištrinti","Delete"],["Nuotrauka","Photo"]
];
var P=[
["Nuotrauka {}","Photo {}"],["Slaptažodis: {}","Password: {}"],["{} · {} · skelbimų: {} · užsakymų: {} · nuo {}","{} · {} · listings: {} · orders: {} · since {}"],
["Įkelsime tik pirmas {} nuotraukas","We will upload only the first {} photos"],["Keliamos nuotraukos {}/{}...","Uploading photos {}/{}..."],
["Skelbimas atnaujintas, bet {} nuotraukų pakeisti nepavyko","Listing updated, but {} photos could not be changed"],["Skelbimas paskelbtas, bet {} nuotraukų įkelti nepavyko","Listing published, but {} photos could not be uploaded"],
["Eilučių: {} · tinkamų: {} · su klaidomis: {}","Rows: {} · valid: {} · with errors: {}"],["eilutė {}","row {}"],["Importuoti {} skelbimų","Import {} listings"],["Kuriami skelbimai {}/{}...","Creating listings {}/{}..."],
["Importuota skelbimų: {}","Listings imported: {}"],["Importas sustojo po {} skelbimų:","Import stopped after {} listings:"],["Pirkti už {}","Buy for {}"],["{} prek. iš krepšelio","{} item(s) from the cart"],
["Pateikta užsakymų: {}, nepavyko: {}","Orders placed: {}, failed: {}"],["Pateikta užsakymų: {}","Orders placed: {}"],["Apmokėti internetu ({})","Pay online ({})"],
["Gauti užsakymai ({})","Received orders ({})"],["Mano pirkimai ({})","My purchases ({})"],["Pasiūlymai ({})","Offers ({})"],["Krepšelis ({})","Cart ({})"],
["Siuntimas: {} · {}","Shipping: {} · {}"],["{} skelb.","{} listings"]
];
var PRE=[
["Nepavyko paskelbti:","Could not publish:"],["Nepavyko:","Failed:"],["Klaida:","Error:"],["Pasirinkta nuotraukų:","Photos selected:"],["Iš viso klientų:","Total customers:"],["· užblokuota:","· blocked:"],
["faile trūksta stulpelių:","columns missing in the file:"],["Siuntimas:","Shipping:"],["· išsiunčiama per","· ships within"],["· Nuo","· Since"],["Skelbimų:","Listings:"]
];
var UNITS=[[" darbo d."," business days"],[" d.d."," business days"]];
var exact=Object.create(null),pats=[];
function norm(s){return s.replace(/\s+/g,' ').trim();}
D.forEach(function(p){exact[norm(p[0])]=p[1];});
P.forEach(function(p){var src=norm(p[0]).replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace(/\{\}/g,'(.+?)');pats.push([new RegExp('^'+src+'$'),p[1]]);});
function fill(t,m){var i=1;return t.replace(/\{\}/g,function(){return m[i++]||'';});}
function core(n){
  var e=exact[n];if(e!==undefined)return e;
  for(var i=0;i<pats.length;i++){var m=pats[i][0].exec(n);if(m)return fill(pats[i][1],m);}
  for(var j=0;j<PRE.length;j++){var pr=PRE[j][0];if(n.indexOf(pr)===0){var rest=n.slice(pr.length).trim();var tr2=rest?core(rest):undefined;var rr=tr2!==undefined?tr2:rest;for(var u=0;u<UNITS.length;u++)rr=rr.split(UNITS[u][0]).join(UNITS[u][1]);return PRE[j][1]+(rr?' '+rr:'');}}
  return undefined;
}
function tr(s){
  var n=norm(s);if(!n)return s;var e=core(n);if(e===undefined)return s;
  var lead=s.match(/^\s*/)[0],trail=s.match(/\s*$/)[0];return lead+e+trail;
}
var lang='lt';
try{var sv=localStorage.getItem('mdlang');if(sv==='en')lang='en';}catch(e){}
try{if(/[?&]lang=en/.test(location.search))lang='en';else if(/[?&]lang=lt/.test(location.search))lang='lt';}catch(e){}
var SKIP={SCRIPT:1,STYLE:1,TEXTAREA:1,NOSCRIPT:1};
function okNode(n){var p=n.parentNode;if(!p||SKIP[p.nodeName])return false;if(p.closest&&p.closest('[data-noi18n]'))return false;return true;}
function doText(n){
  if(!okNode(n))return;var v=n.nodeValue,st=n.__i;if(st&&st.en===v)return;
  var t=tr(v);if(t!==v){n.__i={lt:v,en:t};n.nodeValue=t;}else{n.__i=null;}
}
var ATTRS=['placeholder','title','aria-label','alt'];
function doAttrs(el){
  if(!el.getAttribute||(el.closest&&el.closest('[data-noi18n]')))return;
  ATTRS.forEach(function(a){var v=el.getAttribute(a);if(v==null)return;el.__ia=el.__ia||{};var st=el.__ia[a];if(st&&st.en===v)return;var t=tr(v);if(t!==v){el.__ia[a]={lt:v,en:t};el.setAttribute(a,t);}else{el.__ia[a]=null;}});
}
function walk(root){
  if(root.nodeType===3){doText(root);return;}
  if(root.nodeType!==1)return;
  doAttrs(root);
  var tw=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,null),n;
  while((n=tw.nextNode())){if(n.nodeType===3)doText(n);else doAttrs(n);}
}
function restore(root){
  var tw=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,null),n;
  while((n=tw.nextNode())){
    if(n.nodeType===3){if(n.__i&&n.nodeValue===n.__i.en)n.nodeValue=n.__i.lt;n.__i=null;}
    else if(n.__ia){Object.keys(n.__ia).forEach(function(a){var st=n.__ia[a];if(st&&n.getAttribute(a)===st.en)n.setAttribute(a,st.lt);});n.__ia=null;}
  }
}
var TITLE_LT=document.title;
var TITLE_EN="Motodalys – used motorcycle and scooter parts";
var btn=null;
function apply(){
  document.documentElement.lang=lang==='en'?'en':'lt';
  if(lang==='en'){document.title=TITLE_EN;walk(document.body);}
  else{document.title=TITLE_LT;restore(document.body);}
  var LM={"taisykles.html":"terms.html","privatumas.html":"privacy.html","duk.html":"faq.html"};document.querySelectorAll("a[href]").forEach(function(a){var h=a.getAttribute("href");if(lang==="en"&&LM[h])a.setAttribute("href",LM[h]);else if(lang!=="en"){for(var k in LM){if(LM[k]===h)a.setAttribute("href",k);}}});
  if(btn){btn.textContent=lang==='en'?'LT':'EN';btn.setAttribute('aria-label',lang==='en'?'Lietuvių kalba':'English');}
}
function setLang(l){lang=l;try{localStorage.setItem('mdlang',l);}catch(e){}apply();}
['alert','confirm','prompt'].forEach(function(k){var o=window[k];if(!o)return;window[k]=function(m){if(lang==='en'&&typeof m==='string')m=tr(m);var a=Array.prototype.slice.call(arguments,1);return o.apply(window,[m].concat(a));};});
function init(){
  var nav=document.querySelector('.nav');
  if(nav){btn=document.createElement('button');btn.type='button';btn.className='btn';btn.id='btnLang';btn.setAttribute('data-noi18n','');btn.onclick=function(){setLang(lang==='en'?'lt':'en');};nav.appendChild(btn);}
  new MutationObserver(function(recs){
    if(lang!=='en')return;
    recs.forEach(function(r){
      if(r.type==='characterData')doText(r.target);
      else if(r.type==='attributes')doAttrs(r.target);
      else r.addedNodes.forEach(function(n){walk(n);});
    });
  }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  apply();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
