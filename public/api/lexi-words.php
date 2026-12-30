<?php
/*
 * Ask Lexi's own word list: small everyday words and travel terms, answered at once without the AI (its plan
 * allows few answers a day). Keys in lower case. Only general meanings here: nothing about TripGalileo's prices or rules.
 */
if (basename((string) ($_SERVER['SCRIPT_FILENAME'] ?? '')) === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

return (static function (): array {
    $w = [
        'a' => '“A” is an article: the small word before one thing that is not a particular one, as in “a hotel”. Before a vowel sound it becomes “an”. It is also the first letter of the alphabet.',
        'an' => '“An” is an article. It means the same as “a” and is used before a vowel sound, as in “an island” or “an hour”.',
        'the' => '“The” is the definite article: it points to a particular thing, as in “the hotel you chose”.',
        'i' => '“I” is a pronoun: the person who is speaking or writing. It is always a capital letter.',
        'is' => '“Is” is a verb, a form of “to be”, used with he, she, it or one thing: “breakfast is included”.',
        'are' => '“Are” is a verb, a form of “to be”, used with you, we, they or several things: “taxes are included”.',
        'not' => '“Not” is an adverb. It makes the sentence negative: “lunch is not included”.',
        'and/or' => '“And/or” means one of the two, or both together.',
        'per' => '“Per” is a preposition meaning “for each”: a price per night is the price for each night.',
        'from' => '“From” is a preposition: it shows where something starts. In front of a price it means the lowest starting price, so the final price can be higher.',
        'tripgalileo' => 'TripGalileo is the name of this travel company, based in Bangalore. It plans holidays across India and abroad, with hotels, flights, cabs, cruises, things to do and visa help.',
        'lexi' => 'That is me! I am Lexi, TripGalileo\'s AI travel guide. Ask me about anything you see here, or tell me where you want to go.',
        // stays
        'room only' => 'Room only means the price covers the room and no meals.',
        'bed and breakfast' => 'Bed and breakfast means the room with breakfast. Lunch and dinner are extra.',
        'half board' => 'Half board means breakfast and one main meal, usually dinner, are included with the room.',
        'full board' => 'Full board means breakfast, lunch and dinner are included with the room. Drinks are usually extra.',
        'all inclusive' => 'All inclusive usually means the room, all meals, snacks and many drinks are in one price. What exactly is covered differs by hotel, so check its list.',
        'twin sharing' => 'Twin sharing means two people share one room, and the price shown is for each of them. A person travelling alone usually pays more.',
        'double occupancy' => 'Double occupancy means two people stay in the room. A price on double occupancy is worked out for two sharing.',
        'single occupancy' => 'Single occupancy means one person has the room alone.',
        'check-in' => 'Check-in is when you arrive, show your ID and get your room. For a flight, it is when you get your boarding pass and hand over bags.',
        'check-out' => 'Check-out is when you leave the hotel, settle any bill and return the key. Hotels have a latest time for it.',
        'amenities' => '“Amenities” is a plural noun: the useful extras a place offers, such as Wi-Fi, a pool or parking.',
        'homestay' => 'A homestay is a noun: a room or house where you stay with, or near, a local family instead of in a hotel.',
        'villa' => 'A villa is a noun: a separate holiday house, often with its own garden or pool.',
        'resort' => 'A resort is a noun: a larger holiday hotel with things to do on site, such as pools, restaurants and activities.',
        // trips
        'itinerary' => '“Itinerary” is a noun: the plan of a trip, with the places and activities of each day.',
        'inclusions' => '“Inclusions” is a plural noun: everything the price already covers.',
        'exclusions' => '“Exclusions” is a plural noun: things the price does not cover, which you pay for separately.',
        'sightseeing' => '“Sightseeing” is a noun: visiting the interesting places of a city or area.',
        'honeymoon' => '“Honeymoon” is a noun: the holiday a couple takes after their wedding.',
        'hill station' => 'A hill station is a town in the hills, popular for its cool weather. Munnar, Ooty and Shimla are examples.',
        'houseboat' => 'A houseboat is a noun: a boat you can stay in, with bedrooms and often a cook. They are well known in Kerala and Kashmir.',
        'voucher' => 'A voucher is a noun: the paper or file that proves your booking. You show it at the hotel, to the driver or at the activity.',
        'transfer' => 'In travel, a transfer is the ride between two places, such as the airport and your hotel.',
        'outstation' => 'Outstation means outside your own city. An outstation cab takes you to another town.',
        'peak season' => 'Peak season is the busiest time of the year for a place. Prices are higher and rooms fill up early.',
        'off season' => 'Off season is the quieter time of the year for a place. Prices are often lower, but the weather may be less good.',
        // flights and papers
        'layover' => 'A layover is a noun: the wait at an airport between two flights of the same journey.',
        'non-stop' => 'A non-stop flight goes straight to its destination without landing on the way.',
        'one way' => 'One way means a journey to a place without the trip back.',
        'round trip' => 'Round trip means going to a place and coming back.',
        'pnr' => 'PNR stands for Passenger Name Record: the code of a flight or train booking, used to check its status.',
        'passport' => 'A passport is a noun: the official book from your country that proves who you are and lets you travel abroad. Many countries ask that it is valid for at least 6 more months.',
        'visa on arrival' => 'Visa on arrival means you get the visa at the airport or border when you land, not before the trip. Who can get it depends on your nationality and can change, so check before you travel.',
        'refundable' => '“Refundable” is an adjective: you can get money back if you cancel, within the conditions given.',
        'non-refundable' => '“Non-refundable” is an adjective: the money is not given back if you cancel.',
        'gst' => 'GST stands for Goods and Services Tax, the tax added to most goods and services in India.',
        'emi' => 'EMI stands for Equated Monthly Instalment: paying a cost in equal amounts each month.',
        'otp' => 'OTP stands for One-Time Password: a code sent to you that works once. Never share it with anyone.',
        'mice' => 'In travel, MICE stands for Meetings, Incentives, Conferences and Exhibitions: trips and events for companies.',
        '₹' => '₹ is the sign for the Indian rupee, the money used in India.',
        'inr' => 'INR is the international code for the Indian rupee (₹).',
        'usd' => 'USD is the international code for the United States dollar ($).',
    ];
    $kinds = [
        'a conjunction: a joining word that connects words or parts of a sentence' => ['and' => 'adds things together', 'or' => 'gives a choice', 'but' => 'shows a contrast', 'because' => 'gives the reason', 'if' => 'gives a condition'],
        'a preposition: a small word that shows how things are related' => ['of' => 'shows belonging or connection, as in “a view of the sea”', 'in' => 'means inside a place or a period', 'on' => 'means touching the top of something, or a particular day', 'at' => 'points to an exact place or time', 'to' => 'shows direction, as in “a flight to Dubai”', 'with' => 'means together, or having', 'without' => 'means not having', 'for' => 'shows purpose, or who gets something', 'by' => 'shows who or what does it, or the latest time', 'near' => 'means not far from', 'until' => 'means up to that time'],
        'a pronoun: a word used in place of a name' => ['you' => 'means the person being spoken to', 'we' => 'means the speaker and others', 'they' => 'means other people or things', 'it' => 'means a thing already mentioned', 'he' => 'means a man or boy already mentioned', 'she' => 'means a woman or girl already mentioned'],
        'a possessive word: it shows who something belongs to' => ['your' => 'means belonging to you', 'our' => 'means belonging to us', 'my' => 'means belonging to me', 'their' => 'means belonging to them']
    ];
    foreach ($kinds as $kind => $list)
        foreach ($list as $word => $does)
            $w[$word] = '“' . ucfirst($word) . "” is $kind. It $does.";
    foreach (['check in' => 'check-in', 'check out' => 'check-out', 'checkin' => 'check-in', 'checkout' => 'check-out', 'all-inclusive' => 'all inclusive', 'twin-sharing' => 'twin sharing', 'b&b' => 'bed and breakfast', 'non refundable' => 'non-refundable', 'nonstop' => 'non-stop', 'non stop' => 'non-stop', 'one-way' => 'one way', 'round-trip' => 'round trip', 'homestays' => 'homestay', 'resorts' => 'resort', 'villas' => 'villa'] as $also => $word)
        $w[$also] = $w[$word];
    return $w;
})();
