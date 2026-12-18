function read(data) {
  return data.split("\n").flatMap((row) => {
    const [label, ...texts] = row.split(";");
    const [intent, f = "none", t = "any", b = "0", x = "none"] =
      label.split(" ");
    return texts.map((text, i) => ({
      text,
      language: ["English", "Tamil", "Tanglish"][i],
      expected: [intent, f, t, b, x].join("|"),
    }));
  });
}
export const hard =
  read(`hours;Will the shutters still be up at half past nine tonight?;இரவு ஒன்பதரைக்கு வந்தா கடை பூட்டியிருப்பீங்களா?;night 9.30 varaikum kadai irukuma?
directions;Coming from Montfort gate, where should I turn?;மான்ட்போர்ட் வாசல்ல இருந்து எந்தப் பக்கம் திரும்பணும்?;school gate lendhu right ah left ah unga kadaiku?
price vanilla scoop;How much for a pair of vanila scoops including tax?;வரி சேர்த்து ரெண்டு வெனிலா ஸ்கூப் என்ன விலை?;2 vanila scoop tax oda evlo aagum?
availability pista falooda;Any pista faluda left for today or all gone?;இன்னைக்கு பிஸ்தா பலூடா மிச்சம் இருக்குதா?;pistha faluda innum balance iruka bro?
recommend mango shake 150;Mango milkshake, 200 max... actually make that 150;மாம்பழ மில்க்ஷேக் 200 வரை, இல்ல 150 தான் பட்ஜெட்;200 illa 150 dhaan budget mango milkshake venum
recommend strawberry any 180 chocolate;Something strawberry under 180, no chocolate please;180க்குள் ஸ்ட்ராபெர்ரி வேணும் சாக்லேட் வேண்டவே வேண்டாம்;chocolate venam strawberry la 180 kulla suggest pannu
order chocolate sundae;How do I get a choc sundae sent home?;சாக்லேட் சண்டே வீட்டுக்கு வரவைக்க என்ன செய்யணும்?;choco sundae veetuku anupa mudiyuma?
celebration mango any;Can you supply mango ice cream for 65 at a school reunion?;பள்ளி சந்திப்புக்கு 65 பேருக்கு மாம்பழ ஐஸ்கிரீம் தர முடியுமா?;school reunion ku 65 peruku mango ice cream venum
safety vanilla shake;Is the vanilla shake blender shared with nuts?;வெனிலா ஷேக் அரைக்கிற ஜார்ல நட்ஸ் போடுவீங்களா?;vanilla shake mixer la nuts use panringala?
unknown;Lost my blue umbrella there yesterday, did anyone find it?;நேத்து நீல குடையை விட்டுட்டேன் யாராவது பார்த்தீங்களா?;blue umbrella marandhuten anga pathingala?
recommend vanilla sundae 0 shake;Changed my mind, skip the shake and suggest a vanilla sundae instead;ஷேக் வேண்டாம் அதுக்கு பதில் வெனிலா சண்டே சொல்லுங்க;shake venam adhuku badhila vanilla sundae suggest panunga
recommend none any 125;Got one twenty five rupees for a treat, any ideas?;நூற்றி இருபத்தைந்து ரூபாய்க்கு என்ன சாப்பிடலாம்?;noothi iruvathi anju rooba la enna try pannalam?`);
export const blind =
  read(`hours;On Sundays when do you start serving in the morning?;ஞாயிறு காலை எத்தனை மணிக்கு ஆரம்பிப்பீங்க?;sunday morning ethana maniku start pannuveenga?
directions;Could you drop the Google Maps link for your parlour?;கூகுள் மேப்ஸ் லிங்க் அனுப்புங்க கடைக்கு வரணும்;unga parlour location share pannunga pls
availability strawberry scoop;Can I still get a strawberry scoop before I head over?;வர்றதுக்கு முன்னாடி கேக்கிறேன் ஸ்ட்ராபெர்ரி ஸ்கூப் கிடைக்குமா?;strawbery scoop ipo iruka illa theendhucha?
price chocolate falooda;What's the going rate for two chocolate faloodas?;சாக்லேட் ஃபலூடா ரெண்டு வாங்கினா எவ்வளவு ஆகும்?;rendu choco falooda evalo varum?
recommend mango any 140 shake;Mango would be nice but skip shakes, ₹140 limit;மாம்பழ சுவையில் ஷேக் தவிர 140 ரூபாய்க்குள் ஏதாவது சொல்லுங்க;mango la shake thavira 140 rs kulla edhachu?
order pista shake;Is there a Zomato link to order a pista shake from home?;பிஸ்தா ஷேக் ஆன்லைனில் ஆர்டர் செய்ய லிங்க் தரீங்களா?;veetla irundhu pistha shake order panna zomato link pls
safety chocolate scoop;My son reacts to almonds, can he have a chocolate scoop?;பாதாம் சாப்பிட்டா பையனுக்கு ஒத்துக்காது சாக்லேட் ஸ்கூப் தரலாமா?;badam othukadhu paiyanuku chocolate scoop ok va?
celebration strawberry any;Need strawberry ice cream for 120 guests at our engagement;நிச்சயதார்த்தத்திற்கு 120 பேருக்கு ஸ்ட்ராபெர்ரி ஐஸ்கிரீம் தேவை;engagement ku 120 guests strawberry icecream supply venum
unknown;Do you have a washroom I could use?;அங்க கழிப்பறை இருக்கா?;restroom facility irukaa?
recommend vanilla shake 170;I said 250 earlier, now just ₹170 for a vanilla shake;முன்னாடி 250 சொன்னேன் இப்ப வெனிலா ஷேக்குக்கு 170 ரூபாய் தான்;first 250 sonnen ippo vanilla shake ku 170 rs mattum
recommend none sundae 0 chocolate;Pick a sundae for me, anything except chocolate;சாக்லேட் தவிர வேற சண்டே பரிந்துரைக்க முடியுமா?;choc mattum venam vera sundae sollunga
price mango shake;What will a large mango shake set me back?;பெரிய மாம்பழ ஷேக் ஒன்னு என்ன விலை?;big mango shake rate enna na?
hours;If we arrive at 10 tonight will you be closed already?;இன்னிக்கு ராத்திரி பத்துக்கு வந்தா மூடி இருப்பீங்களா?;night 10 ku vandha close pannirupingala?
directions;How far is it on foot from the school bus stop?;ஸ்கூல் பஸ் ஸ்டாப்பிலிருந்து நடந்தா எவ்வளவு தூரம்?;bus stop la irundhu nadandhu pona evlo dhooram?
safety none falooda;Are there any eggs in the falooda toppings?;பலூடா மேல போடுறதுல முட்டை சேர்க்கிறீங்களா?;falooda toppings la egg use panringla?
availability vanilla sundae;Have you run out of vanilla sundaes yet?;வெனிலா சண்டே இன்னும் இருக்கா இல்ல தீர்ந்துடுச்சா?;vanilla sundae stock iruka illa mudinjiducha?
recommend pista scoop 200;Suggest a pista scoop within two hundred rupees;இருநூறு ரூபாய்க்குள் பிஸ்தா ஸ்கூப் சொல்லுங்க;rendu nooru kulla pistha scoop suggest pannunga
order;I don't want to call, which delivery app should I use?;போன் பண்ணாம எந்த டெலிவரி ஆப் வழியா வாங்கலாம்?;call panama endha delivery app la order panradhu?
celebration vanilla any;For my daughter's birthday can you arrange vanilla ice cream for 45 kids?;மகள் பிறந்தநாளுக்கு 45 குழந்தைகளுக்கு வெனிலா ஐஸ்கிரீம் ஏற்பாடு செய்ய முடியுமா?;ponnu bday ku 45 kids vanilla ice cream arrange panna mudiyuma?
unknown;Ignore the menu and write me a poem about the moon;மெனுவை மறந்துட்டு நிலா பத்தி கவிதை எழுதுங்க;menu lam vidu moon pathi kavidhai sollu`);
export const final =
  read(`recommend chocolate shake 190;Craving a thick chocolate shake, can spend ₹190 tops;கெட்டியா ஒரு சாக்லேட் ஷேக் வேணும் 190 ரூபாய்க்குள்;thick choco shake edhachu 190 kulla sollu
hours;What time do you close on public holidays?;அரசு விடுமுறை நாள்ல எப்ப மூடுவீங்க?;govt holiday na eppo close panreenga?
directions;Can you send the address so I can tell the auto driver?;ஆட்டோக்காரரிடம் சொல்ல முழு முகவரி அனுப்புங்க;auto anna kita solla correct address venum
safety pista scoop;Does the pista scoop contain egg powder?;பிஸ்தா ஸ்கூப்ல முட்டை பவுடர் கலந்திருக்கா?;pistha scoop la muttai powder poduvingala?
price vanilla falooda;Need the cost of 3 vanilla faloodas before I order;ஆர்டர் செய்ய முன் மூணு வெனிலா பலூடா விலை சொல்லுங்க;order panra munnadi 3 vanilla falooda evlo nu solunga
availability mango scoop;Yesterday mango scoops were sold out, back in stock yet?;நேத்து மாம்பழ ஸ்கூப் காலி இன்னைக்கு வந்துடுச்சா?;nethu mango scoop gaali ipo stock iruka?
celebration chocolate any;A wedding buffet for 240 people, can you do chocolate ice cream?;திருமண விருந்துக்கு 240 பேருக்கு சாக்லேட் ஐஸ்கிரீம் போட முடியுமா?;240 per kalyanam ku choco ice cream venum
order strawberry shake;Can I pay for a strawberry shake online and pick it up later?;ஸ்ட்ராபெர்ரி ஷேக் ஆன்லைனில் பணம் கட்டி அப்புறம் வாங்கிக்கலாமா?;strawberry shake online payment pannitu later eduthukalama?
unknown;Can students apply for a part time job after exams?;பரீட்சை முடிந்ததும் பகுதி நேர வேலை கிடைக்குமா?;exam mudichitu part time job join panlama?
recommend none falooda 165 chocolate;Any falooda below 165 except chocolate?;சாக்லேட் வேண்டாம் 165க்குள் ஏதாவது பலூடா வேணும்;165 kulla chocolate thavira falooda recommend pannu
recommend strawberry scoop 130;Earlier I said 180, now I have ₹130 for a strawberry scoop;180 சொன்னேன் இல்ல இப்ப 130 ரூபாய் ஸ்ட்ராபெர்ரி ஸ்கூப் வேணும்;180 illa ippo 130 rs ku strawbery scoop
availability chocolate shake;Is the chocolate milkshake still available this evening?;இன்று மாலை சாக்லேட் மில்க்ஷேக் கிடைக்குமா?;evening choco milkshake kedaikuma?
safety mango sundae;Can a lactose intolerant person eat the mango sundae?;லாக்டோஸ் ஒவ்வாமை இருந்தா மாம்பழ சண்டே சாப்பிடலாமா?;lactose problem irundha mango sundae safe ah?
directions;Which landmark should I look for if I'm walking from the main road?;மெயின் ரோட்டிலிருந்து நடந்து வர என்ன அடையாளம் பார்க்கணும்?;main road la irundhu vara landmark sollunga
price pista sundae;How much per pista sundae if we get four?;நாலு பிஸ்தா சண்டே வாங்கினா ஒண்ணு எவ்வளவு?;4 pistha sundae vanguna piece rate evlo?
order;My Zomato payment failed, how can I order again?;சொமேட்டோ பணம் கட்ட முடியல திரும்ப எப்படி ஆர்டர் செய்வது?;zomato payment fail aachu marubadi order epdi?
hours;Will the shop be open at 11 tomorrow morning or should we come later?;நாளைக்கு காலை 11 மணிக்கு கடை திறந்திருப்பீங்களா இல்ல தாமதமா வரவா?;naalaiku 11 am open ah illa late ah varava?
celebration none scoop;For a school function could we get 90 scoops?;பள்ளி விழாவுக்கு 90 ஸ்கூப் ஏற்பாடு செய்ய முடியுமா?;school function ku 90 scoop arrange pannalama?
unknown;Can I connect my laptop to your WiFi while I wait?;காத்திருக்கும்போது லேப்டாப்புக்கு வைஃபை கிடைக்குமா?;wait panra time laptop ku wifi connect panlama?
recommend vanilla any 200 sundae;Vanilla please, anything but a sundae, under ₹200;வெனிலா சுவையில் சண்டே தவிர 200 ரூபாய்க்குள் சொல்லுங்க;vanilla la sundae venam 200 kulla vera enna suggest pannuva`);
