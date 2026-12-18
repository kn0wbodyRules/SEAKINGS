// Compact labels: intent, flavour, format, budget, exclusion. Optional slots default to none, any, 0, none.
export const languages = ["English", "Tamil", "Tanglish"];
const data = `hours|Still open after 9 tonight?|இரவு ஒன்பது மணிக்கு மேல கடை திறந்திருக்குமா?|9 ku mela shop open ah irukkuma?
directions|I'm by the school gate, which way to your place?|பள்ளி வாசல்ல இருக்கேன், கடைக்கு வழி சொல்லுங்க|school gate la nikkiren unga kadaiku vazhi sollunga
order|Send the Zomato link please|சொமேட்டோ லிங்க் அனுப்புங்க|zomato link anupunga pls
price mango shake|How much for two mango shakes?|ரெண்டு மாம்பழ மில்க்ஷேக் எவ்வளவு?|2 mango milkshake rate enna bro
availability pista scoop|Any pista scoops left?|பிஸ்தா ஸ்கூப் மீதி இருக்கா?|pista scoop stock irukka innum
recommend chocolate sundae 250|Find a chocolate sundae within 250|250 ரூபாய்க்கு உள்ள சாக்லேட் சண்டே காட்டுங்க|choco sundae 250 kulla suggest pannu
celebration|Taking bulk orders for 60 guests?|60 பேருக்கு மொத்தமா ஆர்டர் எடுப்பீங்களா?|60 per ku bulk order edupingala
safety|Is anything peanut free?|வேர்க்கடலை இல்லாதது எது?|peanut illama edhu kedaikum
recommend strawberry shake|Could go for a strawberry shake|ஸ்ட்ராபெர்ரி ஷேக் குடிக்கணும்|strawbery shake venum pa
unknown|Do you have parking for bikes?|பைக் நிறுத்த இடம் இருக்கா?|bike parking unda
hours|When do you open on Sundays?|ஞாயிற்றுக்கிழமை எப்ப கடை திறப்பீங்க?|sunday opening time ena
directions|Can you drop a Maps pin?|வரைபடத்தில் கடை இருப்பிடம் அனுப்ப முடியுமா?|maps pin share pannunga
price vanilla scoop|What's one scoop of vanilla cost?|ஒரு வெண்ணிலா ஸ்கூப் விலை என்ன?|one vanilla scoop evlo agum
order|Is home delivery possible to Kattur?|காட்டூருக்கு வீட்டு டெலிவரி உண்டா?|kattur ku delivery pannuveengala
availability chocolate falooda|Did the chocolate falooda sell out?|சாக்லேட் ஃபலூடா தீர்ந்துடுச்சா?|choclate falooda sold out ah
recommend mango any 150 shake|Mango please, no shakes, max 150|மாம்பழ சுவை வேணும், ஷேக் வேண்டாம், அதிகபட்சம் 150|mango la shake venaam budget 150
safety vanilla|Does the vanilla contain egg?|வெண்ணிலாவில் முட்டை சேர்ப்பீங்களா?|vanilla la muttai irukuma
celebration chocolate|Need chocolate ice cream for 30 at a school function|பள்ளி விழாவுக்கு 30 பேருக்கு சாக்லேட் ஐஸ்கிரீம் தேவை|school function ku chocolate icecream 30 peruku venum
recommend none any 120 chocolate|Under 120 and anything but chocolate|120 ரூபாய்க்குள் சாக்லேட் இல்லாமல் பரிந்துரை செய்யுங்க|120 kulla chocolate thavira sollu
unknown|Who owns this place?|இந்த கடை யாருடையது?|yaar owner inga
directions|Which landmark should I tell the auto driver?|ஆட்டோக்காரருக்கு எந்த அடையாளம் சொல்லணும்?|auto anna kita enna landmark solla
hours|Are you closed for lunch?|மதிய உணவு நேரம் கடை மூடுவீங்களா?|lunch break la shop close pannuvengala
availability strawberry|Do you still have strawberry today?|இன்னும் ஸ்ட்ராபெர்ரி கிடைக்குமா இன்று?|strawberry innum iruka today
price pista falooda|Price of the pistachio falooda please|பிஸ்தா பலூடா எவ்வளவு ரூபாய்?|pistha faluda price sollu
recommend vanilla shake 180|A vanilla milkshake below ₹180 please|180க்குள் வெனிலா மில்க் ஷேக் வேணும்|vanila milk shake venum 180 rs max
order|Can I pay for an order online?|ஆர்டருக்கு ஆன்லைனில் பணம் செலுத்த முடியுமா?|order panna online payment option iruka
celebration strawberry|Can you arrange strawberry ice cream for a wedding?|கல்யாணத்துக்கு ஸ்ட்ராபெர்ரி ஐஸ்கிரீம் ஏற்பாடு செய்ய முடியுமா?|kalyanathuku strawberry ice cream arrange panna mudiyuma
safety mango shake|Mango milkshake for someone lactose intolerant, safe?|லாக்டோஸ் ஒவ்வாமை உள்ளவர் மாம்பழ ஷேக் குடிக்கலாமா?|lactose problem irukavanga mango shake kudikalama
recommend none sundae 200|Recommend a sundae below two hundred|இருநூறு ரூபாய்க்குள் ஒரு சண்டே சொல்லுங்க|rendu nooru kulla sundae recommend pannunga
unknown|Can I join as part time staff?|பகுதி நேர வேலை கிடைக்குமா?|part time job vacancy iruka
hours|What is your closing time tomorrow?|நாளைக்கு எத்தனை மணிக்கு மூடுறீங்க?|naalaiku eppo mooduvinga
directions|Is this branch near Montfort or the bus stand?|இந்த கிளை மான்ட்போர்ட் பக்கமா பேருந்து நிலையம் பக்கமா?|montfort pakkama bus stand pakkama shop
order|My online order is late, where can I track it?|ஆன்லைன் ஆர்டர் தாமதம், எங்கே பார்க்கலாம்?|online order late aaguthu track epdi panrathu
price chocolate shake|How much would a chocolate milk shake be?|சாக்லேட் மில்க் ஷேக் என்ன ரேட்டு?|choco shake rate evlo
availability vanilla|Have you run out of vanilla?|வெனிலா காலியா?|vanilla mudinjiducha
recommend pista any 100|Something pistachio, just ₹100 to spend|நூறு ரூபாய்க்கு பிஸ்தா சுவையில் ஏதாவது|pistha la 100 ku edhachu
safety chocolate sundae|What ingredients go into the chocolate sundae?|சாக்லேட் சண்டேவில் என்னென்ன பொருட்கள் உள்ளன?|chocolate sundae la enna ingredients poduveenga
celebration|Party for 18 this Friday, do you cater?|இந்த வெள்ளி 18 பேருக்கு விருந்து, ஐஸ்கிரீம் தர முடியுமா?|friday 18 guests party catering pandringala
recommend strawberry any 0 falooda|Strawberry sounds good but skip the falooda|ஸ்ட்ராபெர்ரி வேணும், பலூடா மட்டும் வேண்டாம்|strawberry la falooda mattum venam
unknown|What's the WiFi password?|வைஃபை கடவுச்சொல் என்ன?|wifi password enna bro
directions|Give me your exact street address|கடையின் முழு முகவரி சொல்லுங்க|full address venum boss
hours|Open right now or should I come later?|இப்ப திறந்திருக்கா இல்ல அப்புறம் வரட்டுமா?|ippa open ah illa later varava
price strawberry sundae|What do you charge for a strawberry sundae?|ஸ்ட்ராபெர்ரி சண்டே விலை எவ்வளவு?|strawberry sundae ku enna vilai
availability mango|Is mango back in stock yet?|மாம்பழ ஐஸ்கிரீம் மறுபடியும் வந்துடுச்சா?|mango thirumba stock vanthucha
order vanilla shake|Can I order a vanilla shake on Zomato?|வெண்ணிலா ஷேக் சொமேட்டோவில் ஆர்டர் செய்யலாமா?|zomato la vanilla shake order panlama
recommend chocolate scoop 90|Show me chocolate scoops for 90 or less|90 ரூபாய்க்குள் சாக்லேட் ஸ்கூப் காட்டுங்க|90 budget chocolate scoop kaatu
celebration mango|Mango for 40 at our office party, can you quote?|அலுவலக விழாவுக்கு 40 பேருக்கு மாம்பழ ஐஸ்கிரீம் விலை சொல்ல முடியுமா?|office party ku 40 mango ice cream quote venum
safety|My son reacts to cashews. What can he eat?|என் மகனுக்கு முந்திரி ஒத்துக்காது, என்ன சாப்பிடலாம்?|paiyanuku mundhiri othukathu enna sapidalam
recommend none any 300|Two friends, ₹300 total, what would you pick?|நண்பர்கள் இருவர், மொத்தம் 300 ரூபாய், என்ன வாங்கலாம்?|2 friends total 300 dhaan enna try panlam
unknown|Do you accept job applications by email?|வேலைக்கு மின்னஞ்சலில் விண்ணப்பிக்கலாமா?|job ku mail panlama
order|Where is the delivery button?|டெலிவரிக்கு எந்த பட்டனை அழுத்தணும்?|delivery button enga iruku
hours|Are you open on public holidays?|அரசு விடுமுறை நாளில் திறந்திருப்பீர்களா?|govt holiday la kadai thoranthu irukuma
price mango falooda|Tell me the rate for mango falooda|மாம்பழ ஃபலூடா விலை சொல்லுங்கள்|maanga falooda ena rate
directions|How far are you from the railway station?|ரயில் நிலையத்தில் இருந்து கடை எவ்வளவு தூரம்?|station lendhu shop evlo thooram
availability chocolate sundae|Can I still get a chocolate sundae tonight?|இன்றிரவு சாக்லேட் சண்டே கிடைக்குமா?|night chocolate sundae kedaikkuma
recommend vanilla any 0 shake|I like vanilla but don't want a shake|வெண்ணிலா பிடிக்கும் ஆனா ஷேக் வேண்டாம்|vanilla pudikkum but shake venda
safety strawberry|Is strawberry suitable for a dairy allergy?|பால் அலர்ஜி உள்ளவருக்கு ஸ்ட்ராபெர்ரி சரியா?|milk allergy irundha strawberry ok va
celebration|Need ice cream for my daughter's birthday this weekend|இந்த வார இறுதியில் மகள் பிறந்தநாளுக்கு ஐஸ்கிரீம் வேண்டும்|ponnu bday ku weekend icecream venum
recommend chocolate falooda 220|Fancy a chocolate falooda within 220|220க்குள் சாக்லேட் ஃபலூடா வேணும்|chocolate falooda 220 kulla venum
unknown|Can you book a taxi for me?|எனக்கு டாக்ஸி புக் செய்ய முடியுமா?|taxi book panni vidu`;
export const fixtures = data.split("\n").flatMap((line, i) => {
  const [label, ...messages] = line.split("|");
  const [
    intent,
    flavour = "none",
    format = "any",
    budget = "0",
    exclude = "none",
  ] = label.split(" ");
  return messages.map((text, j) => ({
    id: i * 3 + j,
    language: languages[j],
    text,
    expected: [intent, flavour, format, budget, exclude].join("|"),
  }));
});
