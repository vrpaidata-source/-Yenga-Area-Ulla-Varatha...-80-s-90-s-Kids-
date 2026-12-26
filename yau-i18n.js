/* Yenga Area - UI language layer. Usage: YAU_I18N.set('ml') */
(function(){
const L=['ta','en','hi','te','ml','kn','mr','bn','gu','pa','ur','or','as','ne','sa','gom','mai','doi','mni-Mtei','sd'];
// key = text exactly as in the app (trimmed). value = [ta,en,hi,te,ml,kn,mr,bn,gu,pa]
const D={
'Following ✓':['பின்தொடர்கிறீர்கள் ✓', 'Following ✓', 'फ़ॉलो कर रहे हैं ✓', 'ఫాలో అవుతున్నారు ✓', 'ഫോളോ ചെയ്യുന്നു ✓', 'ಅನುಸರಿಸುತ್ತಿದ್ದೀರಿ ✓', 'फॉलो करत आहात ✓', 'ফলো করছেন ✓', 'ફોલો કરો છો ✓', 'ਫਾਲੋ ਕਰ ਰਹੇ ਹੋ ✓'],
'⏳ Pending':['⏳ நிலுவையில்', '⏳ Pending', '⏳ लंबित', '⏳ పెండింగ్', '⏳ തീർപ്പാക്കാനുണ്ട്', '⏳ ಬಾಕಿಯಿದೆ', '⏳ प्रलंबित', '⏳ অপেক্ষমাণ', '⏳ બાકી', '⏳ ਬਕਾਇਆ'],
'முகப்பு':['முகப்பு','Home','होम','హోమ్','ഹോം','ಮುಖಪುಟ','मुख्यपृष्ठ','হোম','હોમ','ਹੋਮ'],
'தேடு':['தேடு','Search','खोजें','వెతకండి','തിരയുക','ಹುಡುಕಿ','शोधा','অনুসন্ধান','શોધો','ਖੋਜੋ'],
'உருவாக்கு':['உருவாக்கு','Create','बनाएँ','సృష్టించు','സൃഷ്ടിക്കുക','ರಚಿಸಿ','तयार करा','তৈরি করুন','બનાવો','ਬਣਾਓ'],
'வெளியேறு':['வெளியேறு','Log out','लॉग आउट','లాగ్ అవుట్','ലോഗ് ഔട്ട്','ಲಾಗ್ ಔಟ್','लॉग आउट','লগ আউট','લૉગ આઉટ','ਲੌਗ ਆਊਟ'],
'சுயவிவரம்':['சுயவிவரம்','Profile','प्रोफ़ाइल','ప్రొఫైల్','പ്രൊഫൈൽ','ಪ್ರೊಫೈಲ್','प्रोफाइल','প্রোফাইল','પ્રોફાઇલ','ਪ੍ਰੋਫਾਈਲ'],
'Profile photo':['சுயவிவரப் படம்','Profile photo','प्रोफ़ाइल फ़ोटो','ప్రొఫైల్ ఫోటో','പ്രൊഫൈൽ ഫോട്ടോ','ಪ್ರೊಫೈಲ್ ಫೋಟೋ','प्रोफाइल फोटो','প্রোফাইল ছবি','પ્રોફાઇલ ફોટો','ਪ੍ਰੋਫਾਈਲ ਫੋਟੋ'],
'My space':['என் இடம்','My space','मेरी जगह','నా స్థలం','എന്റെ ഇടം','ನನ್ನ ಜಾಗ','माझी जागा','আমার জায়গা','મારી જગ્યા','ਮੇਰੀ ਥਾਂ'],
'🌐 Language':['🌐 மொழி','🌐 Language','🌐 भाषा','🌐 భాష','🌐 ഭാഷ','🌐 ಭಾಷೆ','🌐 भाषा','🌐 ভাষা','🌐 ભાષા','🌐 ਭਾਸ਼ਾ'],
'Home':['முகப்பு','Home','होम','హోమ్','ഹോം','ಮುಖಪುಟ','मुख्यपृष्ठ','হোম','હોમ','ਹੋਮ'],
'Explore':['ஆராய்','Explore','एक्सप्लोर','అన్వేషించు','പര്യവേക്ഷണം','ಅನ್ವೇಷಿಸಿ','एक्सप्लोर','এক্সপ্লোর','એક્સપ્લોર','ਐਕਸਪਲੋਰ'],
'Create':['உருவாக்கு','Create','बनाएँ','సృష్టించు','സൃഷ്ടിക്കുക','ರಚಿಸಿ','तयार करा','তৈরি করুন','બનાવો','ਬਣਾਓ'],
'Alerts':['அறிவிப்புகள்','Alerts','अलर्ट','అలర్ట్‌లు','അലേർട്ടുകൾ','ಎಚ್ಚರಿಕೆಗಳು','अलर्ट','অ্যালার্ট','એલર્ટ','ਅਲਰਟ'],
'Messages':['செய்திகள்','Messages','संदेश','సందేశాలు','സന്ദേശങ്ങൾ','ಸಂದೇಶಗಳು','संदेश','বার্তা','સંદેશા','ਸੁਨੇਹੇ'],
'Notifications':['அறிவிப்புகள்','Notifications','सूचनाएँ','నోటిఫికేషన్లు','അറിയിപ്പുകൾ','ಅಧಿಸೂಚನೆಗಳು','सूचना','বিজ্ঞপ্তি','સૂચનાઓ','ਸੂਚਨਾਵਾਂ'],
'Profile':['சுயவிவரம்','Profile','प्रोफ़ाइल','ప్రొఫైల్','പ്രൊഫൈൽ','ಪ್ರೊಫೈಲ್','प्रोफाइल','প্রোফাইল','પ્રોફાઇલ','ਪ੍ਰੋਫਾਈਲ'],
'My profile':['என் சுயவிவரம்','My profile','मेरी प्रोफ़ाइल','నా ప్రొఫైల్','എന്റെ പ്രൊഫൈൽ','ನನ್ನ ಪ್ರೊಫೈಲ್','माझी प्रोफाइल','আমার প্রোফাইল','મારી પ્રોફાઇલ','ਮੇਰੀ ਪ੍ਰੋਫਾਈਲ'],
'Search':['தேடு','Search','खोजें','వెతకండి','തിരയുക','ಹುಡುಕಿ','शोधा','অনুসন্ধান','શોધો','ਖੋਜੋ'],
'Post':['பதிவிடு','Post','पोस्ट करें','పోస్ట్','പോസ്റ്റ്','ಪೋಸ್ಟ್','पोस्ट करा','পোস্ট','પોસ્ટ','ਪੋਸਟ'],
'Send':['அனுப்பு','Send','भेजें','పంపండి','അയയ്ക്കുക','ಕಳುಹಿಸಿ','पाठवा','পাঠান','મોકલો','ਭੇਜੋ'],
'Log out':['வெளியேறு','Log out','लॉग आउट','లాగ్ అవుట్','ലോഗ് ഔട്ട്','ಲಾಗ್ ಔಟ್','लॉग आउट','লগ আউট','લૉગ આઉટ','ਲੌਗ ਆਊਟ'],
'Stories':['ஸ்டோரிகள்','Stories','स्टोरीज़','స్టోరీలు','സ്റ്റോറികൾ','ಸ್ಟೋರಿಗಳು','स्टोरीज','স্টোরি','સ્ટોરીઝ','ਸਟੋਰੀਆਂ'],
'Privacy':['தனியுரிமை','Privacy','गोपनीयता','గోప్యత','സ്വകാര്യത','ಗೌಪ್ಯತೆ','गोपनीयता','গোপনীয়তা','ગોપનીયતા','ਗੋਪਨੀਯਤਾ'],
'Language':['மொழி','Language','भाषा','భాష','ഭാഷ','ಭಾಷೆ','भाषा','ভাষা','ભાષા','ਭਾਸ਼ਾ'],
'Username':['பயனர்பெயர்','Username','उपयोगकर्ता नाम','యూజర్‌నేమ్','ഉപയോക്തൃനാമം','ಬಳಕೆದಾರ ಹೆಸರು','वापरकर्तानाव','ব্যবহারকারীর নাম','વપરાશકર્તા નામ','ਯੂਜ਼ਰਨੇਮ'],
'Bio':['அறிமுகம்','Bio','परिचय','పరిచయం','ബയോ','ಪರಿಚಯ','परिचय','বায়ো','બાયો','ਬਾਇਓ'],
'Area':['ஏரியா','Area','इलाका','ప్రాంతం','പ്രദേശം','ಪ್ರದೇಶ','परिसर','এলাকা','વિસ્તાર','ਇਲਾਕਾ'],
'Loading…':['ஏற்றுகிறது…','Loading…','लोड हो रहा है…','లోడ్ అవుతోంది…','ലോഡ് ചെയ്യുന്നു…','ಲೋಡ್ ಆಗುತ್ತಿದೆ…','लोड होत आहे…','লোড হচ্ছে…','લોડ થઈ રહ્યું છે…','ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…'],
'Save profile':['சுயவிவரத்தைச் சேமி','Save profile','प्रोफ़ाइल सहेजें','ప్రొఫైల్ సేవ్ చేయండి','പ്രൊഫൈൽ സേവ് ചെയ്യുക','ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ','प्रोफाइल जतन करा','প্রোফাইল সংরক্ষণ করুন','પ્રોફાઇલ સાચવો','ਪ੍ਰੋਫਾਈਲ ਸੰਭਾਲੋ'],
'Save settings':['அமைப்புகளைச் சேமி','Save settings','सेटिंग्स सहेजें','సెట్టింగ్‌లు సేవ్ చేయండి','ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക','ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ಉಳಿಸಿ','सेटिंग्ज जतन करा','সেটিংস সংরক্ষণ করুন','સેટિંગ્સ સાચવો','ਸੈਟਿੰਗਾਂ ਸੰਭਾਲੋ'],
'Save Preferred Language':['விருப்ப மொழியைச் சேமி','Save Preferred Language','पसंदीदा भाषा सहेजें','ఇష్టమైన భాష సేవ్ చేయండి','ഇഷ്ട ഭാഷ സേവ് ചെയ്യുക','ಆದ್ಯತೆಯ ಭಾಷೆ ಉಳಿಸಿ','पसंतीची भाषा जतन करा','পছন্দের ভাষা সংরক্ষণ করুন','પસંદગીની ભાષા સાચવો','ਪਸੰਦੀਦਾ ਭਾਸ਼ਾ ਸੰਭਾਲੋ'],
'🌐 Preferred Language':['🌐 விருப்ப மொழி','🌐 Preferred Language','🌐 पसंदीदा भाषा','🌐 ఇష్టమైన భాష','🌐 ഇഷ്ട ഭാഷ','🌐 ಆದ್ಯತೆಯ ಭಾಷೆ','🌐 पसंतीची भाषा','🌐 পছন্দের ভাষা','🌐 પસંદગીની ભાષા','🌐 ਪਸੰਦੀਦਾ ਭਾਸ਼ਾ'],
'⚙️ Privacy & settings':['⚙️ தனியுரிமை & அமைப்புகள்','⚙️ Privacy & settings','⚙️ गोपनीयता और सेटिंग्स','⚙️ గోప్యత & సెట్టింగ్‌లు','⚙️ സ്വകാര്യതയും ക്രമീകരണങ്ങളും','⚙️ ಗೌಪ್ಯತೆ & ಸೆಟ್ಟಿಂಗ್‌ಗಳು','⚙️ गोपनीयता व सेटिंग्ज','⚙️ গোপনীয়তা ও সেটিংস','⚙️ ગોપનીયતા અને સેટિંગ્સ','⚙️ ਗੋਪਨੀਯਤਾ ਅਤੇ ਸੈਟਿੰਗਾਂ'],
'🔒 Private account':['🔒 தனிப்பட்ட கணக்கு','🔒 Private account','🔒 निजी खाता','🔒 ప్రైవేట్ ఖాతా','🔒 സ്വകാര്യ അക്കൗണ്ട്','🔒 ಖಾಸಗಿ ಖಾತೆ','🔒 खाजगी खाते','🔒 ব্যক্তিগত অ্যাকাউন্ট','🔒 ખાનગી એકાઉન્ટ','🔒 ਨਿੱਜੀ ਖਾਤਾ'],
'🔖 Saved':['🔖 சேமித்தவை','🔖 Saved','🔖 सहेजे गए','🔖 సేవ్ చేసినవి','🔖 സേവ് ചെയ്തവ','🔖 ಉಳಿಸಿದವು','🔖 जतन केलेले','🔖 সংরক্ষিত','🔖 સાચવેલા','🔖 ਸੰਭਾਲੇ'],
'🚫 Blocked':['🚫 தடுக்கப்பட்டவர்கள்','🚫 Blocked','🚫 ब्लॉक किए गए','🚫 బ్లాక్ చేసినవి','🚫 ബ്ലോക്ക് ചെയ്തവർ','🚫 ನಿರ್ಬಂಧಿತರು','🚫 ब्लॉक केलेले','🚫 ব্লক করা','🚫 બ્લૉક કરેલા','🚫 ਬਲੌਕ ਕੀਤੇ'],
'🔔 Beep ஒலி':['🔔 பீப் ஒலி','🔔 Beep sound','🔔 बीप ध्वनि','🔔 బీప్ శబ్దం','🔔 ബീപ് ശബ്ദം','🔔 ಬೀಪ್ ಶಬ್ದ','🔔 बीप आवाज','🔔 বিপ শব্দ','🔔 બીપ અવાજ','🔔 ਬੀਪ ਆਵਾਜ਼'],
'📍 Area-வை மறை':['📍 ஏரியாவை மறை','📍 Hide my area','📍 मेरा इलाका छिपाएँ','📍 నా ప్రాంతాన్ని దాచు','📍 എന്റെ പ്രദേശം മറയ്ക്കുക','📍 ನನ್ನ ಪ್ರದೇಶ ಮರೆಮಾಡಿ','📍 माझा परिसर लपवा','📍 আমার এলাকা লুকান','📍 મારો વિસ્તાર છુપાવો','📍 ਮੇਰਾ ਇਲਾਕਾ ਲੁਕਾਓ'],
'🎁 Invite friends':['🎁 நண்பர்களை அழை','🎁 Invite friends','🎁 दोस्तों को आमंत्रित करें','🎁 స్నేహితులను ఆహ్వానించండి','🎁 സുഹൃത്തുക്കളെ ക്ഷണിക്കുക','🎁 ಸ್ನೇಹಿತರನ್ನು ಆಹ್ವಾನಿಸಿ','🎁 मित्रांना आमंत्रित करा','🎁 বন্ধুদের আমন্ত্রণ জানান','🎁 મિત્રોને આમંત્રિત કરો','🎁 ਦੋਸਤਾਂ ਨੂੰ ਸੱਦਾ ਦਿਓ'],
'✏️ Edit profile':['✏️ சுயவிவரத்தைத் திருத்து','✏️ Edit profile','✏️ प्रोफ़ाइल संपादित करें','✏️ ప్రొఫైల్ సవరించండి','✏️ പ്രൊഫൈൽ എഡിറ്റ് ചെയ്യുക','✏️ ಪ್ರೊಫೈಲ್ ಸಂಪಾದಿಸಿ','✏️ प्रोफाइल संपादित करा','✏️ প্রোফাইল সম্পাদনা','✏️ પ્રોફાઇલ સંપાદિત કરો','✏️ ਪ੍ਰੋਫਾਈਲ ਸੋਧੋ'],
'யார் பார்க்கலாம்?':['யார் பார்க்கலாம்?','Who can see this?','कौन देख सकता है?','ఎవరు చూడగలరు?','ആർക്ക് കാണാം?','ಯಾರು ನೋಡಬಹುದು?','कोण पाहू शकतो?','কে দেখতে পারবে?','કોણ જોઈ શકે?','ਕੌਣ ਦੇਖ ਸਕਦਾ ਹੈ?'],
'🌍 Public':['🌍 எல்லோரும்','🌍 Public','🌍 सार्वजनिक','🌍 పబ్లిక్','🌍 പൊതു','🌍 ಸಾರ್ವಜನಿಕ','🌍 सार्वजनिक','🌍 সবার জন্য','🌍 જાહેર','🌍 ਜਨਤਕ'],
'இது நம்ம ஏரியா., நம்ம இடம்':['இது நம்ம ஏரியா, நம்ம இடம்','This is our area, our place','यह हमारा इलाका है, हमारी जगह','ఇది మన ప్రాంతం, మన చోటు','ഇത് നമ്മുടെ പ്രദേശം, നമ്മുടെ ഇടം','ಇದು ನಮ್ಮ ಪ್ರದೇಶ, ನಮ್ಮ ಜಾಗ','हा आपला परिसर, आपली जागा','এটা আমাদের এলাকা, আমাদের জায়গা','આ આપણો વિસ્તાર, આપણી જગ્યા','ਇਹ ਸਾਡਾ ਇਲਾਕਾ, ਸਾਡੀ ਥਾਂ'],
'இந்தத் தேர்வு உங்கள் கணக்கில் மட்டும் சேமிக்கப்படும். App-ன் UI மொழி மாறாது.':['இந்தத் தேர்வு உங்கள் கணக்கில் சேமிக்கப்படும். App முழுவதும் இந்த மொழியில் மாறும்.','This choice is saved to your account. The whole app will switch to this language.','यह चुनाव आपके खाते में सहेजा जाएगा। पूरा ऐप इसी भाषा में बदल जाएगा।','ఈ ఎంపిక మీ ఖాతాలో సేవ్ అవుతుంది. యాప్ మొత్తం ఈ భాషలోకి మారుతుంది.','ഈ തിരഞ്ഞെടുപ്പ് നിങ്ങളുടെ അക്കൗണ്ടിൽ സേവ് ആകും. ആപ്പ് മുഴുവൻ ഈ ഭാഷയിലേക്ക് മാറും.','ಈ ಆಯ್ಕೆ ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಇಡೀ ಆ್ಯಪ್ ಈ ಭಾಷೆಗೆ ಬದಲಾಗುತ್ತದೆ.','ही निवड तुमच्या खात्यात जतन होईल. संपूर्ण अ‍ॅप या भाषेत बदलेल.','এই পছন্দ আপনার অ্যাকাউন্টে সংরক্ষিত হবে। পুরো অ্যাপ এই ভাষায় বদলে যাবে।','આ પસંદગી તમારા એકાઉન્ટમાં સચવાશે. આખી એપ આ ભાષામાં બદલાઈ જશે.','ਇਹ ਚੋਣ ਤੁਹਾਡੇ ਖਾਤੇ ਵਿੱਚ ਸੰਭਾਲੀ ਜਾਵੇਗੀ। ਪੂਰੀ ਐਪ ਇਸ ਭਾਸ਼ਾ ਵਿੱਚ ਬਦਲ ਜਾਵੇਗੀ।'],
'உங்களுக்கு விருப்பமான மொழியைத் தேர்வு செய்யுங்கள்.':['உங்களுக்கு விருப்பமான மொழியைத் தேர்வு செய்யுங்கள்.','Choose your preferred language.','अपनी पसंदीदा भाषा चुनें।','మీకు ఇష్టమైన భాషను ఎంచుకోండి.','നിങ്ങളുടെ ഇഷ്ട ഭാഷ തിരഞ്ഞെടുക്കുക.','ನಿಮ್ಮ ಆದ್ಯತೆಯ ಭಾಷೆಯನ್ನು ಆರಿಸಿ.','तुमची पसंतीची भाषा निवडा.','আপনার পছন্দের ভাষা বেছে নিন।','તમારી પસંદગીની ભાષા પસંદ કરો.','ਆਪਣੀ ਪਸੰਦੀਦਾ ਭਾਸ਼ਾ ਚੁਣੋ।']
};
const ATTR=['placeholder','title','aria-label','alt'];
const orig=new WeakMap(); let cur=localStorage.getItem('yau_lang_pick')||'', busy=false;
const tr=(s,l)=>{const r=D[s.trim()];return r?r[L.indexOf(l)]??null:null};
/* Member-written text must stay as typed: short words are translated only inside buttons, labels, headings and menus */
const ui=n=>{const p=n.parentElement;if(!p||p.closest('[translate="no"],textarea,[contenteditable="true"]'))return false;
  return n.nodeValue.trim().length>25||!!p.closest('button,label,h1,h2,h3,h4,nav,summary,.lang-pref-tag')};
function node(n,l){
  if(n.nodeType===3){
    if(!ui(n)) return;
    if(!orig.has(n)) orig.set(n,{t:n.nodeValue,s:null});
    const o=orig.get(n); if(o.s!==null&&n.nodeValue!==o.s&&n.nodeValue!==o.t)o.t=n.nodeValue; if(o.t.trim()===''||n.parentNode&&/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName))return;
    const v=tr(o.t,l); if(v!==null){const next=o.t.replace(o.t.trim(),v); if(n.nodeValue!==next)n.nodeValue=next; o.s=next} else if(n.nodeValue!==o.t&&D[o.t.trim()]===undefined&&n._yau)n.nodeValue=o.t;
    n._yau=1;
  } else if(n.nodeType===1){
    for(const a of ATTR){const x=n.getAttribute&&n.getAttribute(a); if(!x)continue;
      const k='_o_'+a; if(n[k]===undefined)n[k]=x; const v=tr(n[k],l); if(v!==null&&x!==v)n.setAttribute(a,v)}
    n.childNodes.forEach(c=>node(c,l));
  }
}
/* Default: put back the text the app was written with, without reloading */
function restore(n){
  if(n.nodeType===3){const o=orig.get(n); if(o){if(o.s!==null&&n.nodeValue===o.s)n.nodeValue=o.t; orig.delete(n)} return}
  if(n.nodeType!==1)return;
  for(const a of ATTR){const k='_o_'+a; if(n[k]!==undefined){n.setAttribute(a,n[k]); delete n[k]}}
  n.childNodes.forEach(restore);
}
function apply(){if(!cur)return;busy=true;try{node(document.body,cur)}finally{busy=false}
  document.documentElement.lang=cur}
function set(l){
  if(l===''){ if(!cur)return; try{localStorage.removeItem('yau_lang_pick')}catch(e){} cur=''; restore(document.body); document.documentElement.lang='en'; const s=document.getElementById('profileLang'); if(s)s.value=''; return }
  if(!L.includes(l))return; cur=l; const pl=document.getElementById('profileLang'); if(pl)pl.value=l; try{localStorage.setItem('yau_lang_pick',l)}catch(e){} apply() }
new MutationObserver(()=>{ if(!busy) apply() }).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
window.YAU_I18N={set,get:()=>cur,dict:D,langs:L};
if(document.readyState!=='loading')apply(); else document.addEventListener('DOMContentLoaded',apply);
})();

/* Google Translate fallback: translates everything the dictionary above does not cover */
(function(){
  const api=window.YAU_I18N; if(!api)return;
  const dictSet=api.set; let timer=null;
  function cookie(l){
    const v='googtrans=/auto/'+l+';path=/';
    document.cookie=v; document.cookie=v+';domain=.'+location.hostname;
  }
  function push(l,tries){
    clearTimeout(timer);
    const c=document.querySelector('.goog-te-combo');
    if(c&&c.options.length){ c.value=l; c.dispatchEvent(new Event('change')); return; }
    if(tries<40) timer=setTimeout(()=>push(l,tries+1),250);
  }
  let loaded=false;
  function clearCookie(){
    const gone='googtrans=;path=/;expires=Thu, 01 Jan 1970 00:00:00 GMT';
    document.cookie=gone; document.cookie=gone+';domain=.'+location.hostname;
  }
  api.set=function(l){
    if(l===''){ clearCookie(); dictSet(''); if(loaded)location.reload(); return; }
    if(!api.langs.includes(l))return;
    cookie(l); dictSet(l); if(loaded)push(l,0); else start();
  };
  window.yauGoogleInit=function(){
    new google.translate.TranslateElement({pageLanguage:'auto',includedLanguages:api.langs.join(','),autoDisplay:false},'yauGoogle');
    push(api.get(),0);
  };
  function start(){
    if(loaded||!api.get())return; loaded=true;
    cookie(api.get());
    const box=document.createElement('div'); box.id='yauGoogle'; box.style.display='none';
    document.body.appendChild(box);
    const st=document.createElement('style');
    st.textContent='.goog-te-banner-frame,iframe.skiptranslate,#goog-gt-tt{display:none!important}body{top:0!important}[class*="VIpgJd-ZVi9od"],.goog-te-spinner-pos{display:none!important}';
    document.head.appendChild(st);
    const s=document.createElement('script');
    s.src='https://translate.google.com/translate_a/element.js?cb=yauGoogleInit';
    document.body.appendChild(s);
  }
  if(!api.get())clearCookie();
  if(document.readyState!=='loading')start(); else document.addEventListener('DOMContentLoaded',start);
})();

/* Keep usernames and the language list exactly as written */
(function(){
  const S='#languageChoices,#profileLang,.meta>b,.feeditem b,.nt>b,.pvh h3';
  const mark=()=>document.querySelectorAll(S).forEach(e=>{if(e.getAttribute('translate')!=='no'){e.setAttribute('translate','no');e.classList.add('notranslate')}});
  new MutationObserver(mark).observe(document.documentElement,{childList:true,subtree:true});
  mark(); document.addEventListener('DOMContentLoaded',mark);
})();
