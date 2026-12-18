import { languages } from "./fixtures.mjs";
const lines = `hours|none|any|0|none;Can we pop in after the movie at 10 pm? Are you open?;படம் முடிஞ்சு பத்து மணிக்கு வந்தா கடை திறந்திருப்பீங்களா?;10 mani show mudinja apram shop open ah bro
directions|none|any|0|none;Where exactly is your Kattur outlet?;காட்டூர் கடை சரியா எங்க இருக்கு?;Kattur branch correct ah enga?
order|none|any|0|none;Which app do I use for takeaway orders?;பார்சல் ஆர்டருக்கு எந்த ஆப் பயன்படுத்தணும்?;parcel order panna endha app use pananum?
price|mango|scoop|0|none;What would three scoops of mango cost me?;மூணு மாம்பழ ஸ்கூப் வாங்கினா என்ன விலை?;3 mango scoops evalo kaasu?
availability|vanilla|shake|0|none;Can I get a vanilla shake today or is it finished?;இப்போ வெண்ணிலா ஷேக் கிடைக்குதா இல்ல முடிஞ்சதா?;vanilla shake ipo kedakutha illa gaali ah?
recommend|strawberry|any|175|shake;Anything strawberry up to ₹175, without a shake;175 ரூபாய்க்கு ஸ்ட்ராபெர்ரி வேணும் ஷேக் வேண்டாம்;175 kulla strawberry la shake venam vera sollu
recommend|pista|falooda|0|none;I'd love a pistachio falooda;பிஸ்தா ஃபலூடா குடிக்க ஆசை;pistha falooda try pananum
celebration|chocolate|any|0|none;We're planning a chocolate ice cream bar at a reception for 80;வரவேற்பு நிகழ்ச்சிக்கு 80 பேருக்கு சாக்லேட் ஐஸ்கிரீம் தேவை;reception ku 80 per chocolate icecream supply pannuveengala
safety|none|any|0|none;My kid has a severe milk allergy. Any options?;குழந்தைக்கு பால் ஒவ்வாமை. என்ன கொடுக்கலாம்?;paal allergy iruka kuzhandhaiku edhu okay
recommend|none|any|0|chocolate;I am bored of chocolate so please avoid it;சாக்லேட் சாப்பிட்டு அலுத்துவிட்டது வேற சுவை சொல்லுங்க;chocolate bore adikuthu adhu illama vera suggest pannunga
unknown|none|any|0|none;Is there a place to charge my phone?;மொபைல் சார்ஜ் போட முடியுமா?;phone charge potukalama anga
recommend|vanilla|sundae|160|none;Show me a vanilla sundae for up to 160 rupees;160 ரூபாய்க்குள் வெண்ணிலா சண்டே பரிந்துரைக்கவும்;vanilla sundae 160 rs kula kaaminga`;
export const fresh = lines.split("\n").flatMap((line, i) => {
  const [expected, ...msgs] = line.split(";");
  return msgs.map((text, j) => ({
    id: i * 3 + j,
    language: languages[j],
    expected,
    text,
  }));
});
