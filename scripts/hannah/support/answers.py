"""
Everything support Hannah can say, and the ways customers ask it. Edit THIS file to train her, then run make_support.py.

A(id, chance, answer, open page or None, questions..., pay=True)
  chance   'will'  customers will ask this      'might' they may ask it      'can' they could ask it
  answer   what she says on video: short, spoken, only what the site really does. A changed sentence needs a new clip.
  questions  other ways to ask the same thing, separated by |
  pay=True  true only while online payment is closed: these few are made again when the payment gateway opens
"""
G = []          # (group title, [answers])


def group(title):
    G.append((title, []))


def A(id, chance, answer, page, questions, pay=False):
    G[-1][1].append({'id': id, 'chance': chance, 'answer': ' '.join(answer.split()), 'page': page,
                     'q': [q.strip() for q in questions.split('|') if q.strip()], 'pay': pay})


# ------------------------------------------------------------------------------------------------ sign-up, sign-in
group('Sign up and sign in')
A('signup', 'will', "Signing up is free. Tap Sign in at the top right, enter your mobile number, and type the six digit code we send you. If you're new, add your name and email, and your account is ready.", '/account',
  'how do i sign up|how to create an account|register|registration|open new account|make an account|join tripgalileo|sign up process|i am new here|how can i register')
A('signin', 'will', "Tap Sign in at the top right. You can use your mobile number with a six digit code, your email and password, or your Google account.", '/account',
  'how do i sign in|how to log in|login|log in to my account|where is login|sign in options|access my account')
A('signup-free', 'might', "Yes, a TripGalileo account is completely free. There's no joining fee, and you only pay for the trips you book.", None,
  'is signing up free|does an account cost money|membership fee|joining fee|are there any charges to register')
A('need-account', 'might', "You can look at everything without an account. Sign in when you book, so your bookings, vouchers and invoices stay safely in one place.", None,
  'do i need an account to book|can i book without signing in|book as guest|is login compulsory|why do i need to sign in')
A('otp-missing', 'will', "Please check the mobile number is right and your phone has network. Wait for the timer to finish, then tap Resend code. If it still doesn't come, sign in with your email or Google instead.", None,
  'i did not get the otp|otp not received|code not coming|no otp|did not receive verification code|otp is not coming|otp delay|resend otp|where is my code')
A('otp-wrong', 'will', "Use only the newest code, because older ones stop working. If it still says invalid, tap Resend code and type the new six digits carefully.", None,
  'otp is invalid|wrong otp|code is not working|invalid code|otp expired|incorrect otp|verification failed')
A('forgot-password', 'will', "On the sign in window choose email, then tap Forgot password. We'll email you a six digit code, and you can set a new password right there.", None,
  'i forgot my password|reset password|change my password|password not working|cannot remember password|new password|email or password is incorrect')
A('google-fail', 'might', "If Google sign in doesn't open, allow pop-ups for our site and try once more. You can always use your mobile number or email instead.", None,
  'google sign in not working|google login failed|continue with google problem|gmail login error')
A('signin-trouble', 'will', "Sorry about that. Refresh the page, check your internet, and try another way to sign in: mobile, email or Google. If it still fails, tell me and I'll send this to our team.", None,
  'i cannot sign in|unable to login|cannot login|login problem|login error|cannot access my account|account is not opening|sign in failed')
A('change-number', 'might', "Your sign in number protects your account, so our team changes it for you. Please email support.tripgalileo@gmail.com from your registered email, with your old and new numbers.", None,
  'change my mobile number|i lost my number|new phone number|update registered mobile|i changed my sim|old number not working|can i change my number|change my number')
A('signout', 'can', "Open the menu under your name at the top right and tap Sign out. On a shared computer, always sign out when you finish.", None,
  'how do i sign out|log out|logout|sign out of my account')
A('account-safe', 'might', "Yes. We never show your password to anyone, and we never ask for your code or password on a call or in a chat. Please don't share them with anyone, even someone who says they're from TripGalileo.", None,
  'is my account safe|account hacked|someone asked for my otp|should i share otp|is my password safe|security of my account|i shared my otp')
A('stop-messages', 'can', "I can't stop them from here, but our team can. Please email support.tripgalileo@gmail.com with your mobile number and email, and they'll take you off our offers list.", None,
  'how do i stop your messages|unsubscribe me|stop sending me messages|stop whatsapp messages|dont send me offers|remove me from your list|stop emails')
A('delete-account', 'might', "You can ask us to delete your account and your data. Please email support.tripgalileo@gmail.com from your registered email, and our team will take care of it.", None,
  'delete my account|close my account|remove my data|deactivate account|erase my information')

# ------------------------------------------------------------------------------------------------ account
group('My account and bookings')
A('find-booking', 'will', "Sign in and open My Bookings. Trips you book while signed in show there straight away. A trip booked with our team appears once it's linked to your account.", '/account',
  'where is my booking|find my booking|see my bookings|my trips|view my booking|show my reservations|check my booking|where are my bookings')
A('booking-not-showing', 'will', "Please check you're signed in with the same mobile number or email you used to book. If it's still missing, send me your booking reference and our team will link it for you.", '/account',
  'my booking is not showing|booking missing|cannot see my booking|booking disappeared|booking not in my account|no bookings found')
A('booking-status', 'will', "Open My Bookings and choose your trip: it shows the latest status. We also send you a WhatsApp message when your booking is confirmed.", '/account',
  'what is my booking status|is my booking confirmed|booking confirmation|status of my reservation|has my trip been confirmed|when will my booking be confirmed|did my booking go through')
A('pending-booking', 'will', "Waiting for confirmation means we have your request, but it isn't booked yet and nothing has been charged. Our team checks it with the hotel, airline or partner, then messages you on WhatsApp.", '/account',
  'my booking is pending|booking still pending|waiting for confirmation|why is my booking not confirmed|payment pending status|booking submitted but not confirmed|how long does confirmation take', pay=True)
A('voucher', 'will', "Your voucher is in My Bookings once the trip is confirmed and fully paid. Open the booking and tap Download voucher. Keep it on your phone, and carry a photo ID for every guest.", '/account',
  'where is my voucher|download voucher|hotel voucher|i need my voucher|get my ticket|booking document|download ticket|e ticket')
A('invoice', 'will', "Open the booking in My Bookings and tap Download invoice. If the invoice isn't there yet, tell me and our team will send it.", '/account',
  'i need an invoice|send me the bill|download invoice|gst invoice|bill for my booking|receipt|tax invoice|get my bill')
A('edit-profile', 'might', "Open My Account, then Profile. You can change your name, contact details, address, photo and passport details there. Remember to tap Save Changes.", '/account/profile',
  'edit my profile|change my name|update my email|update address|change profile photo|edit personal information|update my details')
A('passport-details', 'can', "You can save your passport details in your profile, so bookings are filled in for you. It's optional, and we use them only for your bookings and visas.", '/account/profile',
  'add passport details|why do you need my passport|save passport|passport information|is my passport data safe')
A('wishlist', 'might', "Tap the heart on any holiday or hotel to save it. You'll find everything you saved under Trips, in Saved trips.", None,
  'how do i save a trip|wishlist|saved trips|favourites|where are my saved hotels|heart button|save for later')
A('rewards', 'might', "Open My Account and choose Rewards. It shows what's ready for you now and what's still coming. Points and offers not marked as live can't be used yet.", '/account/rewards',
  'rewards|loyalty points|tripgalileo cash|membership tier|how do i use my points|cashback|my rewards|earn points')
A('quotation', 'will', "Your quotations are in My Account. Open one to read it, then message your travel advisor on WhatsApp to approve it or ask for changes.", '/account',
  'where is my quotation|see my quote|approve quotation|change my quotation|i got a quote|accept the quote|quotation status')

# ------------------------------------------------------------------------------------------------ holidays
group('Holiday packages')
A('book-holiday', 'will', "Open Holiday packages and choose a trip you like. Pick your date, hotel category and travellers, then tap Choose date and book. Nothing is charged now, and our team confirms everything with you.", '/packages',
  'how do i book a holiday|book a package|book a tour|how to book holiday package|i want to book a trip|holiday booking process|reserve a package', pay=True)
A('package-included', 'will', "Every package page lists what's included and what's not, with the day by day plan. Please read both lists before you book, and ask me about anything unclear.", '/packages',
  'what is included in the package|inclusions|exclusions|are meals included|is flight included in package|does the package include hotel|what do i get in the package')
A('package-price', 'will', "The price on a package is a starting price per person, for two people sharing a room. The final price depends on your dates, hotel and travellers, and our team confirms it before you pay.", None,
  'package price|what does twin sharing mean|per person twin sharing|how much does a trip cost|why did the price change|is this the final price|price per person|cost of package|starting from price meaning|final price is different')
A('customise', 'will', "Yes, you can change almost everything: the hotel, days, meals, cabs and activities. Do it in the day by day plan on the package page, and our team confirms the new price.", '/packages',
  'can i customise my package|change the itinerary|modify package|add extra days|change hotel in package|personalise my trip|customize the tour|remove an activity')
A('lock-price', 'might', "Tap Lock this price on a holiday to hold today's price without paying. The page shows how many hours it's held. Our team calls you to confirm the hotels and how to pay.", '/packages',
  'what is price lock|lock the price|hold the price|how long is the price locked|price lock expired|book now pay later holiday', pay=True)
A('make-own', 'might', "Use Make your own package. Tell our AI where, when and how you like to travel, and it drafts a day by day plan with a price estimate. Then our travel experts confirm it.", '/make-your-own-package',
  'make my own package|plan my own trip|ai trip planner|create itinerary|build my own holiday|plan with ai|custom trip')
A('group-tours', 'might', "Our group tours have fixed dates, a tour manager and one price. Open Group tours to see dates and seats left. For your own group of ten or more, ask for a private group quote.", '/group-tours',
  'group tours|fixed departure|join a group|group booking|school trip|college trip|tour for 20 people|private group')
A('honeymoon', 'might', "Congratulations! Open our honeymoon packages, choose a place, and tell us about any special touches you'd like. Our team will confirm what can be arranged.", '/packages?theme=honeymoon',
  'honeymoon packages|trip for couples|anniversary trip|romantic holiday|just married')
A('family-senior', 'might', "Of course. Tell us the ages of the children and any needs for older travellers, like a slower pace or fewer stairs. Our team plans the hotels and days around that.", '/enquiry',
  'travelling with kids|trip with parents|senior citizens|family trip with children|elderly travellers|baby on the trip|child price')
A('accessible', 'can', "Please tell us what you need, such as a wheelchair, a ground floor room or a step free car. Our team checks with every hotel and partner before you book, so there are no surprises.", '/enquiry',
  'wheelchair|disabled traveller|accessibility|special assistance|ground floor room|mobility needs|handicapped')
A('best-time', 'might', "It depends on the place. Kerala and Goa are lovely from October to March, Ladakh from June to September, and Kashmir is beautiful for most of the year. Tell our team your dates and they'll guide you.", '/packages',
  'best time to visit|when should i travel|weather in|which month is good|season for kashmir|when to go to goa')
A('cart', 'can', "The holiday cart keeps your stay, cabs and tours together, so you book them all at once. Each part is confirmed by its own partner, and can be cancelled on its own.", '/trip',
  'holiday cart|what is the cart|book hotel and cab together|cart is empty|remove from cart|add to cart')

# ------------------------------------------------------------------------------------------------ hotels
group('Hotels and stays')
A('book-hotel', 'will', "Open Stays, type your city, dates and guests, and choose a hotel. Pick a room, enter the guest details, check everything once, and submit. Nothing is charged now. Our team confirms it with you.", '/hotels',
  'how do i book a hotel|hotel booking|book a room|reserve hotel|find a stay|book a resort|how to book stay', pay=True)
A('hotel-none', 'might', "Check the spelling of the place first, then try nearby dates or a nearby city. Clearing the filters also helps. If you still find nothing, send us the details and we'll look for you.", '/hotels',
  'no hotels found|hotel not available|hotel search not working|cannot find hotel|sold out|no rooms available')
A('hotel-cancel', 'will', "Every room shows its own cancellation rule before you book. Open the booking in My Bookings and tap Cancel. You'll see any charge first, so you can decide.", '/account',
  'cancel my hotel|hotel cancellation|cancel room booking|is hotel refundable|free cancellation hotel|hotel cancellation charges')
A('checkin-time', 'might', "Check in and check out times are on the hotel's page and your voucher. For an early check in or late check out, ask us in advance. The hotel decides, and may charge for it.", None,
  'check in time|check out time|early check in|late check out|when can i enter the room|what time is check in')
A('hotel-id', 'might', "Every guest needs a government photo ID, such as Aadhaar, a driving licence or a passport. The main guest's name should match the booking.", None,
  'what id is needed at hotel|documents for hotel|id proof|can unmarried couples stay|local id accepted|aadhaar for hotel')
A('hotel-problem', 'will', "I'm sorry about that. Please show your voucher to the hotel's front desk first. If they can't fix it, call us on +91 88847 00008 or message us on WhatsApp, and our team will speak to the hotel.", None,
  'hotel says no booking|hotel says there is no booking in my name|hotel refused check in|room is dirty|bad room|problem at hotel|hotel not giving room|hotel is different from photos|hotel denied my booking')
A('extra-guest', 'can', "Add every guest and each child's age when you search, so the price is right. To add someone later, tell our team, because the hotel must agree and may charge extra.", None,
  'add a guest|extra bed|extra person in room|child stays free|add more people to hotel|how many people per room')

# ------------------------------------------------------------------------------------------------ flights
group('Flights')
A('book-flight', 'will', "Open Flights, enter where you're flying from and to, and your dates. Choose a fare and enter the travellers' names. We check the fare and message you on WhatsApp before any ticket is made. Nothing is charged now.", '/flights',
  'how do i book a flight|flight booking|book air ticket|search flights|book plane ticket|flight tickets|book a one way flight', pay=True)
A('flight-ticket', 'will', "Your ticket is ready only when you see the airline's booking code, called the PNR. It appears in My Bookings, and we send it on WhatsApp once the airline issues the ticket.", '/account',
  'where is my pnr|flight ticket not received|is my ticket issued|pnr number|airline confirmation|ticket not generated|e ticket not received')
A('flight-names', 'will', "Names must match the passport or ID exactly. Airlines rarely allow big changes, so if you see a mistake, tell us straight away. The airline decides what's possible, and may charge for it.", None,
  'wrong name on ticket|name correction|spelling mistake in ticket|change passenger name|name does not match passport')
A('flight-change', 'might', "Changing a flight depends on the fare rules, and the airline may charge a fee plus any fare difference. Send me your booking reference and the new date, and our team will check it.", None,
  'change my flight date|reschedule flight|postpone flight|change flight time|modify flight|earlier flight')
A('flight-cancel', 'will', "Open the flight in My Bookings and tap Cancel. You'll see what the airline gives back before you confirm. Some fares give no money back.", '/account',
  'cancel my flight|cancel flight ticket|flight refund|flight cancellation charges|refund for flight ticket|is my flight refundable')
A('flight-delay', 'might', "Please check the airline's app or the airport screens first, because they're the most up to date. If the airline cancels your flight, tell us, and we'll help you with a refund or another flight, by the airline's rules.", None,
  'my flight was cancelled by the airline what next|airline cancelled my flight|flight delayed|flight cancelled by airline|airline has cancelled the flight|airline cancelled my flight|missed my flight|missed connection|flight is late')
A('baggage', 'will', "Baggage depends on the airline and the fare. You'll see the check in bag with each fare, and on your booking. Extra bags can be bought from the airline.", None,
  'baggage allowance|how much luggage|cabin bag|extra baggage|luggage limit|check in bag|how many kilos')
A('web-checkin', 'might', "You check in on the airline's own website or app, using your PNR and last name. It usually opens one or two days before the flight. Seats and meals can often be chosen there too.", None,
  'web check in|online check in|boarding pass|choose my seat|seat selection|meal on flight')
A('airport-time', 'can', "Reach the airport at least two hours before a flight within India, and three hours before an international flight.", None,
  'when should i reach the airport|how early for flight|airport reporting time|what time to go to airport')

# ------------------------------------------------------------------------------------------------ cabs
group('Cabs')
A('book-cab', 'will', "Our cabs are launching soon, so you can't book one online just yet. Our team can still arrange a car with your hotel or holiday. Open Cabs and tap Ask us, or message us on WhatsApp.", '/cabs',
  'how do i book a cab|book a taxi|airport transfer|book a car with driver|outstation cab|local cab|airport pickup')
A('driver-details', 'will', "The driver's name, car number and your trip code come to your WhatsApp before the trip. You can also see the driver on the map from your booking page.", '/account',
  'who is my driver|driver details|driver number|car number|driver not assigned|when will i get driver details|track my cab|where is my driver')
A('driver-late', 'will', "I'm sorry. Open your booking page to see the driver on the map. If the driver isn't there or isn't answering, call us now on +91 88847 00008 and our team will sort it out.", '/account',
  'driver has not come|cab is late|driver not answering|driver not picking up|cab did not arrive|driver cancelled|waiting for cab|my driver is late|driver is late')
A('cab-otp', 'might', "Give the trip code to your driver only when you're in the right car. Check the car number first. That code starts your trip.", None,
  'what is trip otp|cab otp|start trip code|give otp to driver|ride code')
A('cab-cancel', 'might', "Open the cab booking from your WhatsApp link or My Bookings and tap Cancel. It's free until the time shown on the booking.", '/account',
  'cancel my cab|cab cancellation|cancel taxi|cab cancellation charges')
A('cab-extra', 'might', "Your booking shows what the fare covers. On trips priced by distance, tolls, parking and extra kilometres are added at the end. If a driver asks for more than that, don't pay it, and tell us.", None,
  'driver asking extra money|toll charges|parking charges|extra km charges|cab fare too high|night charges|driver demanded money')
A('left-in-cab', 'can', "Tell us quickly, with your booking reference and what you left behind. Our team will contact the cab partner and let you know on WhatsApp.", None,
  'i left my bag in the cab|lost item|forgot phone in taxi|lost and found|left something in car')
A('cab-quotes', 'can', "For a trip of several days, a wedding or many cars, tell our team your dates, places and number of people. Our cabs are launching soon, so for now the team arranges it and confirms the price first.", '/cabs',
  'cab for many days|wedding cars|driver for whole trip|tempo traveller|multiple cars|quotes from cab partners')

# ------------------------------------------------------------------------------------------------ cruises, things to do, visa, pets, corporate
group('Cruises, things to do, visa, pets and company trips')
A('cruise', 'might', "Open Cruises, choose where you sail from and where you want to go, and pick one you like. Send your details, and our team confirms the date and price before you pay.", '/cruises',
  'how do i book a cruise|cruise booking|dinner cruise|cruise price|dhow cruise|ship trip', pay=True)
A('activities', 'might', "Open Things to do and choose a place and date. Reserve it with your details, and nothing is charged now. We check with the operator, then send you your confirmation.", '/sightseeing',
  'book an activity|things to do|sightseeing tickets|tours in dubai|desert safari|attraction tickets|book sightseeing', pay=True)
A('meeting-point', 'can', "Your meeting point and time are on your voucher. Please arrive about fifteen minutes early, and message us on WhatsApp if you can't find it.", '/account',
  'where is the meeting point|where do i go for the tour|pickup for activity|tour start place|what time does tour start')
A('visa', 'will', "Our visa team helps you apply. Open Visa, choose the country, and send your dates. They'll call you with the documents you need and the fee.", '/visa',
  'visa help|i need a visa|how to apply for visa|tourist visa|do i need a visa|visa for dubai|visa for thailand|visa process')
A('visa-docs', 'will', "It depends on the country and your passport. Most ask for a passport valid for at least six months, photos, bank statements and your travel plan. Our visa team gives you the exact list.", '/visa',
  'documents for visa|visa documents|documents required for visa|what papers are needed for visa|visa photo size|bank statement for visa')
A('visa-status', 'might', "The embassy decides how long it takes and whether to approve. For the latest on yours, share your reference and our visa team will message you on WhatsApp.", None,
  'visa status|how long does visa take|visa processing time|is my visa approved|when will i get my visa')
A('visa-rejected', 'might', "I'm sorry to hear that. The embassy makes that decision, and visa fees aren't returned. Our visa team can look at the reason with you, and tell you if you can apply again.", '/visa',
  'visa rejected|visa refused|visa fee refund|visa denied|will i get money back if visa is rejected')
A('passport-validity', 'might', "Most countries want your passport to be valid for at least six months after you return, with blank pages for stamps. Please check this before you book.", None,
  'passport validity|passport expiring soon|passport expired|is my passport valid|passport six months')
A('pets', 'might', "Yes, many trips can include your pet. Open Travel with your pet, and fill in your trip, your pet's details, photos and papers. Our team checks the rules and confirms. Sending it isn't a confirmed booking.", '/pet-friendly',
  'can i travel with my dog|pet travel|take my cat on flight|pet friendly hotel|travelling with a pet|paws|pet on train')
A('pet-papers', 'can', "Keep your pet's vaccination record and a recent health certificate from a vet. Flying abroad may also need a microchip and an import permit. The airline or train decides the final rule.", '/pet-friendly',
  'documents for pet|pet vaccination certificate|pet health certificate|pet request rejected|status of my pet request')
A('insurance', 'might', "You can ask for travel insurance when you book a hotel. Our team sends you the plans and prices on WhatsApp, and you choose before paying.", None,
  'travel insurance|trip insurance|medical cover|insurance claim|do i need insurance|cover for lost baggage')
A('corporate', 'might', "For offsites, conferences and company trips, open Corporate and MICE and send a short brief. Our team replies with options within forty eight hours.", '/corporate-mice',
  'corporate travel|company trip|team outing|conference booking|office trip|mice|event for employees')

# ------------------------------------------------------------------------------------------------ payment
group('Payment, offers and prices')
A('how-to-pay', 'will', "Right now, nothing is charged on our website. You send your booking, our team confirms it, and then shares how to pay. Please pay only with the details we send you from TripGalileo.", None,
  'how do i pay|payment options|payment methods|can i pay online|pay by upi|pay by credit card|where do i pay|how to make payment|net banking', pay=True)
A('when-to-pay', 'will', "For holidays, an advance of normally twenty five percent confirms the booking. The balance is due fifteen days before travel, unless your quote says something else.", None,
  'when do i have to pay|advance payment|how much advance|balance payment|due date|full payment or part|pay in parts')
A('pay-link', 'might', "Our team sends it after your booking is confirmed. If you're expecting one and it hasn't come, share your booking reference and I'll ask the team to send it again.", None,
  'i did not get payment link|payment link not received|payment link expired|payment link not working|send payment link again', pay=True)
A('pay-failed', 'will', "Please don't pay again straight away. Check your bank messages first. If money has left your account, share your booking reference and the bank's transaction number, and our team will trace it.", None,
  'payment failed|money deducted but not booked|amount debited|transaction failed|payment not going through|payment stuck|money gone but no confirmation')
A('charged-twice', 'might', "I'm sorry, let's get that checked. Share your booking reference and both transaction numbers. Our team will confirm it, and any extra payment goes back the way it came.", None,
  'charged twice|double payment|paid two times|duplicate charge|deducted two times')
A('pay-proof', 'might', "Share your booking reference and the transaction number with our team on WhatsApp. They'll match your payment and send your receipt.", None,
  'i have paid|payment done|i made the payment|payment not updated|send receipt for payment|payment not showing')
A('emi', 'can', "Monthly instalments aren't available on our website right now. Holidays can usually be paid as an advance and then the balance, and our team will explain your dates.", None,
  'emi|pay monthly|instalments|no cost emi|pay later option|loan for trip', pay=True)
A('hello500', 'will', "Use the code HELLO500 for five hundred rupees off your first holiday, hotel or cab booking. It's for new customers, once per person, and our team takes it off your final price.", None,
  'any discount|coupon code|promo code|offers|hello500|first booking offer|voucher code|discount for new users')
A('student-discount', 'might', "Some airlines offer student fares, if you have a valid student ID. On Flights, choose Student and search, then tap Check student fare on the flight you like. Our team checks it with the airline and messages you on WhatsApp.", '/flights',
  'student discount|do you have student discount|discount for students|student offer|i am a student any discount|student fare|student fare flight|student flight ticket|student concession|student extra baggage|college student offer|student id discount')
A('train-bus', 'might', "We don't sell train or bus tickets on our website. If your holiday needs a train or a bus, message our team on WhatsApp, and they'll tell you what they can arrange.", None,
  'do you sell train tickets|book a train ticket|train booking|book a bus|bus ticket|railway ticket|irctc|can you book a train|bus booking')
A('special-fares', 'might', "Some airlines have special fares for armed forces, senior citizens, and doctors and nurses. On Flights, choose yours and search, then tap Check on the flight you like. Our team checks it with the airline and messages you.", '/flights',
  'army discount|armed forces fare|defence discount|military fare|senior citizen discount|senior citizen fare|senior citizen concession on flight|is there any concession for my father a senior citizen|discount for old people|doctor discount|nurse discount|doctors fare|special fare|special fares|ex serviceman discount')
A('coupon-fail', 'might', "Check the spelling of the code first. HELLO500 works once, on your first booking, in rupees. If that's you and it still fails, tell us your booking reference and our team will check it.", None,
  'coupon not working|promo code invalid|code is not valid|discount not applied|hello500 not working')
A('price-changed', 'might', "Hotel and airline prices move all day. We check the price again just before booking, and we always show you the new total first. You never pay more without agreeing.", None,
  'why did the price increase|price went up|price is different now|hidden charges|extra charges|price changed at checkout')
A('taxes', 'can', "The price details on each booking show taxes and fees. Some hotels also collect a small local tax at the hotel, and we show that separately.", None,
  'is gst included|taxes and fees|tax on booking|what is this tax|tourist tax|resort fee')
A('gst-number', 'can', "Yes. When you book a hotel, open billing details and tick that you have a GST number. Enter it with your company name, and it will be on your invoice.", None,
  'add gst number|company gst|input credit|business invoice|gst on hotel booking')
A('currency', 'can', "Tap the flag at the top to choose your country, language and currency. Prices in other currencies are a guide, and your final bill shows the exact amount.", None,
  'change currency|show prices in usd|see price in dollars|pay in another currency|prices in euro|currency option')
A('cheaper', 'can', "Prices are often lower on weekdays and outside holidays, and when you book early. If you've seen a better price somewhere, share it with our team and they'll see what they can do.", None,
  'can i get a better price|cheaper option|best price|price match|too expensive|give me discount|negotiate price')

# ------------------------------------------------------------------------------------------------ change, cancel, refund
group('Changes, cancellation and refunds')
A('cancel', 'will', "Open My Bookings, choose the trip, and tap Cancel. You'll see any charge before you confirm. For a holiday package, please write to your trip manager on WhatsApp or email.", '/account',
  'i want to cancel my booking|cancel my trip|how do i cancel|cancellation process|cancel booking|cancel my package|cancel the holiday')
A('cancel-charges', 'will', "For packages, cancelling thirty days or more before travel costs ten percent. From fifteen to twenty nine days it's fifty percent. With less than fifteen days left, or if you don't travel, there's no refund, unless your quote says otherwise.", '/refund',
  'cancellation charges|how much will you deduct if i cancel|cancellation policy|how much will be deducted|cancellation fee|penalty for cancelling|what if i cancel late|will i get full refund')
A('refund-time', 'will', "Once a refund is approved, it goes back the way you paid. It usually takes seven to fourteen working days after we receive the money from the hotel, airline or partner.", '/refund',
  'when will i get my refund|refund not received|refund status|how long does refund take|where is my refund|refund pending|money not returned')
A('refund-howto', 'might', "Cancel the booking first, then the refund follows its cancellation rule. If you think you should get more, share your booking reference and the reason, and our team will review it.", '/refund',
  'how do i get a refund|i want my money back|request refund|claim refund|refund policy|refund rules')
A('refund-less', 'might', "The refund is what's left after the cancellation charge and anything that can't be refunded, like some flight tickets and visa fees. Share your reference, and our team will send you the exact breakup.", None,
  'refund amount is less|why less refund|partial refund|refund is wrong|refund breakup|deducted too much')
A('change-dates', 'will', "Yes, dates can often be changed if the hotel, airline and partners allow it. There may be a charge. Share your booking reference and your new dates, and our team will check.", None,
  'change my travel dates|reschedule my trip|postpone my trip|change booking date|move my holiday|prepone')
A('change-travellers', 'might', "Tell us as early as you can, with the names and ages. Our team checks with the hotel, airline and cab, and tells you the new price before anything changes.", None,
  'add a traveller|remove a person|change number of people|one person is not coming|add my friend to booking')
A('not-refundable', 'might', "Flight and train tickets, visa fees, permits and some peak season hotels follow the supplier's own rules, so they may not be refundable. We show this before you book.", '/refund',
  'what is not refundable|non refundable|no refund|is visa fee refundable|train ticket refund')
A('we-cancel', 'can', "Weather, road closures or government orders can change a trip. If that happens, our team contacts you with other plans, and explains your options clearly.", None,
  'what if tripgalileo cancels|trip cancelled by you|bad weather|landslide|strike|flood|government order|natural disaster')
A('emergency-cancel', 'can', "I'm so sorry. Please message our team with your booking reference and any medical or official paper you have. They'll ask the hotel and airline to help, though each one decides for itself.", None,
  'medical emergency cancel|death in family|i am sick and cannot travel|hospital|accident before trip|family emergency')

# ------------------------------------------------------------------------------------------------ during the trip, complaints
group('During the trip, complaints and safety')
A('emergency', 'will', "If anyone is in danger, call the local emergency number first. In India, that's one one two. Then call us on +91 88847 00008, and our team will help you with the trip.", None,
  'emergency|help me now|i am in danger|accident|need urgent help|police|ambulance|i am stuck|stranded')
A('trip-problem', 'will', "I'm sorry your trip isn't going smoothly. Message your trip manager on WhatsApp, or call +91 88847 00008, with your booking reference and what's wrong. That's the fastest way to fix it while you're there.", None,
  'problem during my trip|service is bad|guide did not come|not as promised|trip is going wrong|itinerary not followed|need help on my trip')
A('complaint', 'will', "I'm sorry we let you down. Tell me what happened, with your booking reference. I'll send it to our team as a complaint, and they'll reply to you personally.", None,
  'i have a complaint|raise a complaint|bad experience|very disappointed|worst service|i am angry|file a grievance|not happy with service|escalate')
A('no-reply', 'will', "I'm sorry you've been waiting. Give me your booking reference and mobile number, and I'll send a reminder to the team right now.", None,
  'nobody is replying|no response from team|no one called me|not answering whatsapp|still waiting for reply|you did not call back|no response to my enquiry')
A('lost-passport', 'can', "Report it to the local police and get a copy of the report. Then contact your country's nearest embassy. Call us too on +91 88847 00008, so we can help with hotels and flights while you wait.", None,
  'lost my passport|passport stolen|lost documents abroad|my bag was stolen|theft on trip')
A('scam', 'might', "Please don't pay, and don't share any code. TripGalileo never asks for your password or code. Send us a screenshot at support.tripgalileo@gmail.com, and our team will check it.", None,
  'is this call from tripgalileo|fake call|fraud|scam|someone asked money in your name|is this message real|suspicious payment link|phishing')
A('trust', 'might', "TripGalileo is a travel company based in Bangalore, powered by Jatta M Kommerce. Your prices, what's included and the cancellation rules are written down before you pay.", '/about',
  'is tripgalileo genuine|can i trust you|are you a real company|is it safe to book|who owns tripgalileo|about tripgalileo|legit')
A('review', 'can', "Thank you, we'd love to hear it. Open the menu under your name and choose the feedback option. Your message goes straight to our team.", None,
  'give feedback|write a review|rate my trip|suggestion|share my experience|testimonial')

# ------------------------------------------------------------------------------------------------ contact and team
group('Talking to our team')
A('contact', 'will', "You can call or WhatsApp us on +91 88847 00008, or email support.tripgalileo@gmail.com. We usually reply within two working hours.", '/contact',
  'contact number|customer care number|phone number|email address|how can i contact you|whatsapp number|support email|helpline|reach you')
A('email-us', 'will', "Please email us with your details at support.tripgalileo@gmail.com. Write your name, your mobile number, your booking reference and what you need, and our team will reply to you there.", '/contact',
  'what is your email|support email|email id|email address of tripgalileo|can i email you|where do i email|mail id|send you an email|email support')
A('hours', 'might', "Our office is open Monday to Saturday, from nine thirty in the morning to seven thirty in the evening, Indian time. WhatsApp is open all seven days, and I'm here any time.", '/contact',
  'working hours|when are you open|office timings|are you open on sunday|support timing|24 hours')
A('office', 'can', "Our office is in Bangalore, at the World Trade Center in Malleswaram West. The full address and directions are on our Contact page.", '/contact',
  'where is your office|where are you located|office address|visit your office|location of tripgalileo|branch')
A('human', 'will', "Of course. I'm an AI, so let me pass you to our team. Tell me your booking reference, if you have one, and what you need. They'll message you on WhatsApp.", None,
  'talk to a person|are you a robot|am i talking to a machine|speak to human|connect to agent|real person please|customer care executive|talk to someone|call me back|human support')
A('what-can-you-do', 'might', "I can help you sign up, find a booking, understand a price, cancel, get a refund, or sort out a problem on your trip. Just ask me in your own words.", None,
  'what can you do|how can you help me|what can i ask|help|what do you know|support options')

# ------------------------------------------------------------------------------------------------ website and app
group('Website and app')
A('site-problem', 'will', "Sorry about that. Please refresh the page, or close it and open it again. If it still doesn't work, tell me which page it was and what you saw, and I'll report it.", None,
  'website not working|website not opening|page not loading|site is slow|error on website|blank page|button not working|something went wrong|screen is stuck|app not working')
A('language', 'might', "Tap the flag at the top of the page and choose your language. Our website works in more than two hundred languages.", None,
  'change language|hindi language|website in my language|other languages|tamil|do you speak hindi|translate the site')
A('app', 'might', "Yes, we have an Android app. Open the app page on your phone and tap Download. On an iPhone, just use our website. Everything works there too.", '/app',
  'do you have an app|download app|android app|iphone app|app store|install tripgalileo|play store')
A('app-install', 'can', "Your phone warns about any app that isn't from the Play Store. Tap Download anyway, then allow the install in Settings when it asks. The app page shows each step.", '/app',
  'app not installing|install blocked|download anyway|unknown source|app warning')
A('lexi', 'can', "Lexi is our chat assistant. Tap the round button at the bottom right, or select any words on a page and tap Ask Lexi. I'm here for support on video.", None,
  'who is lexi|what is ask lexi|chat with lexi|difference between hannah and lexi|chatbot')
A('privacy', 'can', "We use your details only for your bookings and to help you, and we never sell them. You can read exactly what we keep on our Privacy page.", '/privacy',
  'privacy policy|what data do you collect|do you sell my data|is this call recorded|who can see my details')
A('terms', 'can', "You'll find our terms, and our cancellation and refund policy, at the bottom of every page. Ask me about any part that isn't clear.", '/terms',
  'terms and conditions|booking terms|rules|legal terms|policy page')
A('careers', 'can', "Thank you for your interest! Open Careers at the bottom of our website to see the jobs open now.", None,
  'jobs|careers|work with you|vacancy|internship|hiring')

# ------------------------------------------------------------------------------------------------ business accounts
group('TripGalileo for Business')
A('biz-join', 'will', "Tap List your business at the top. Choose your kind of business, pick your package, and create your account. We check your details, then your free trial starts.", '/business',
  'list my business|become a partner|vendor registration|list my property|register my hotel|join as travel agent|sell on tripgalileo|register my cabs|b2b sign up')
A('biz-included', 'might', "Every business gets a website with themes, its own CRM, and WhatsApp integration. If you already have a website, choose something else in its place. You can add more tools any time.", '/business',
  'what do i get in business account|business features|b2b package|what is included for vendors|crm for my agency|website for my business')
A('biz-trial', 'might', "The free trial is thirty days, and we don't ask for a card. After it ends you have seven more days to activate. Then the account locks, but your data stays safe.", '/business',
  'free trial|how long is the trial|trial ended|do you need my card|trial expired|after free trial')
A('biz-verify', 'might', "Open your portal and tap Send a new code for WhatsApp, or Send the email again. Confirming one of them is enough. Check your spam folder for the email.", '/b2b',
  'business code not received|verify my business|confirm email business|whatsapp code for business|verification email not received')
A('biz-approval', 'might', "Our team checks every new business before the trial starts. There's nothing for you to do. We email you as soon as you're approved.", '/b2b',
  'business not approved|when will you approve my business|when will my business be approved|account under review|we are checking your details|approval pending')
A('biz-crm-login', 'will', "Sign in to your business portal and tap Open my CRM. One click and you're in. You can also change your CRM email or password there.", '/b2b',
  'crm password not working|my crm password is not working|forgot crm password|open my crm|crm login not working|crm password|invalid email or password crm|how do i open crm|crm credentials')
A('biz-staff', 'might', "In your CRM, open your team settings and add each person with their email. They get an invite, set their own password, and see only what you allow. Ask them to check spam too.", '/b2b',
  'add my staff|invite employee|employee did not get invite|add team member|staff login|user permissions')
A('biz-website', 'might', "In your portal, tap Make my website. Pick a theme, add your name, logo and colours, and it's ready. It opens to visitors when your trial starts.", '/b2b',
  'make my website|change website theme|business website|edit my website|website not showing|website themes')
A('biz-domain', 'can', "Yes. In your portal, open Use your own web address and follow the steps. If you already have a website, keep it, and we'll help you bring its enquiries into your CRM.", '/b2b',
  'use my own domain|connect my domain|i already have a website|connect my website|custom domain|enquiry button')
A('biz-activate', 'might', "Open your portal and tap Activate now. Our team sends you the payment details, and your account opens as soon as it's paid. Your data is kept safe.", '/b2b',
  'activate my account|business account locked|my portal is locked|renew my plan|how to pay for business plan|extend my trial', pay=True)
A('biz-price', 'might', "The price of each tool is shown while you choose your package, and our team confirms the final price before you pay anything.", '/business',
  'business plan price|how much is crm|b2b pricing|cost for agents|monthly charges for business|subscription cost', pay=True)
A('biz-password', 'might', "On the business sign in page, tap Forgot your password. We send a six digit code to your business WhatsApp number, and you can set a new password.", '/b2b/login',
  'forgot business password|b2b login|business sign in|portal password|cannot login to business portal')
A('partner-driver', 'can', "Drivers sign in from Driver sign in at the bottom of the page. If a trip or your login isn't showing, ask your cab company first, then message us.", None,
  'driver login|i am a driver|driver app|partner sign in|my trips as driver|chauffeur sign up')

# ------------------------------------------------------------------------------------------------ what she says in the conversation itself (not questions)
SAY = {
    'welcome': "Hello, welcome to TripGalileo video call support! I'm Hannah. How can I help you?",
    'handover': "Our audio support will assist you further in your language. One moment, please.",
    'hi': "Hello! It's so lovely to meet you. How can I help you today?",
    'how-are-you': "I'm doing great, thank you for asking! I hope you're having a lovely day too. How can I help you?",
    'kind': "Aww, thank you, that's so kind of you! Is there anything else I can help you with?",
    'hello': "Hi, I'm Hannah, TripGalileo's AI support assistant. What can I help you with today?",
    'hello-back': "Welcome back! Hannah here, from TripGalileo support. What can I help you with?",
    'more': "Is there anything else I can help you with?",
    'solved': "Did that solve it for you?",
    'glad': "Wonderful, I'm glad that's sorted!",
    'again': "Sorry, I didn't catch that. Could you say it in a few simple words?",
    'pick': "I want to get this right. Which one of these is closest to what you need?",
    'reading': "Good question. I've written the answer for you here.",
    'open': "Of course, I'm opening it for you now.",
    'ask-ref': "Could you type your booking reference? If you don't have one, just say no.",
    'ask-phone': "Which mobile number should our team message you on?",
    'ask-issue': "Please tell me what happened, in your own words.",
    'bad-phone': "That number doesn't look right. Could you type it again, with ten digits?",
    'sent': "Thank you. I've sent this to our team with everything you told me. They'll message you on WhatsApp.",
    'send-fail': "I couldn't send that just now. Please message us on WhatsApp, on +91 88847 00008.",
    'sorry': "I'm really sorry about that. Let's sort it out together.",
    'wait': "One moment, let me check that for you.",
    'cannot': "I don't want to guess on that one. Shall I send it to our team, so they can answer you properly?",
    'other': "I'm here for TripGalileo support, so I may not be the best one for that. Is there something about your trip or account I can help with?",
    'are-you-ai': "Yes, I'm an AI. My face and voice are made by a computer, and I answer from what TripGalileo has taught me. If I can't help, our team will.",
    'thanks': "You're very welcome!",
    'bye': "Thank you for calling TripGalileo support. Have a wonderful day!",
    'quiet': "Are you still there? Take your time, I'm listening.",
    'english': "I'll write my answers in your language, right here beside me.",
}
