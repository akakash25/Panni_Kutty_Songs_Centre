/* ============================================================
   Panni Kutty's Song Centre — Tracklist Catalog
   ============================================================ */

// Overwritten during Android APK CI build to stream from GitHub Pages.
const MUSIC_BASE_URL = './music/';

function buildSongSrc(filename) {
  return MUSIC_BASE_URL + encodeURIComponent(filename);
}

/**
 * FEATURED SPECIAL SONGS (sung by AK AKASH)
 * ------------------------------------------------------------
 * To add a new song at the TOP of the Featured Special list in the future:
 * 1. Put the audio file in `music/`
 * 2. Add its entry at index 0 of `FEATURED_SPECIAL_SONGS` below.
 * "Surprise Me" plays ONLY from `FEATURED_SPECIAL_SONGS`.
 */
const FEATURED_SPECIAL_SONGS = [
  {
    id: 'special-oxygen',
    title: 'Oxygen',
    artist: 'AK AKASH',
    album: "AK AKASH Special",
    singer: 'AK AKASH',
    language: 'Tamil',
    featured: true,
    isSpecial: true,
    file: 'oxygen.mp4',
    mood: 'Special • Acoustic',
    accent: '#ff2e7e'
  },
  {
    id: 'special-kadhal-en-kaviye',
    title: 'Kadhal En Kaviye',
    artist: 'AK AKASH',
    album: "AK AKASH Special",
    singer: 'AK AKASH',
    language: 'Tamil',
    featured: true,
    isSpecial: true,
    file: 'kadhal yen kaviye.mp4',
    mood: 'Special • Romantic',
    accent: '#ec4899'
  }
];

const CASUAL_SONGS = [
  { id: 'track-01', title: 'Kadhal Aasai', artist: 'Yuvan Shankar Raja', album: 'Anjaan', singer: 'Yuvan Shankar Raja', language: 'Tamil', file: 'kaadhal aasai.mp3' },
  { id: 'track-03', title: 'Oru Paarvaiyil', artist: 'Ranjith Govind', album: 'Siva Manasula Sakthi', singer: 'Ranjith Govind', language: 'Tamil', file: 'oru paarvaiyil.mp3' },
  { id: 'track-04', title: 'Don Uh Don Uh', artist: 'Anirudh Ravichander', album: 'Maari', singer: 'Anirudh', language: 'Tamil', file: 'don uh don uh.mp3' },
  { id: 'track-05', title: 'Yaanji', artist: 'Anirudh Ravichander', album: 'Vikram Vedha', singer: 'Anirudh', language: 'Tamil', file: 'yaanjii.mp3' },
  { id: 'track-06', title: 'Sirukki Vaasam', artist: 'Anand Aravindakshan', album: 'Kodi', singer: 'Anand Aravindakshan', language: 'Tamil', file: 'sirukki vaasam.mp3' },
  { id: 'track-07', title: 'Venmegam Pennaga', artist: 'Hariharan', album: 'Yaaradi Nee Mohini', singer: 'Hariharan', language: 'Tamil', file: 'venmegam pennaga.mp3' },
  { id: 'track-08', title: 'Nee Kavidhaigalaa', artist: 'Pradeep Kumar', album: 'Maragatha Naanayam', singer: 'Pradeep Kumar', language: 'Tamil', file: 'nee kavidhaigalaa.mp3' },
  { id: 'track-09', title: 'Idhuvum Kadanthu Pogum', artist: 'Sid Sriram', album: 'Netrikann', singer: 'Sid Sriram', language: 'Tamil', file: 'idhuvum kadanthu pogum.mp3' },
  { id: 'track-10', title: 'Magale', artist: 'Sai Abhyankkar', album: 'Baththa', singer: 'Sai Abhyankkar', language: 'Tamil', file: 'magale.mp3' },
  { id: 'track-11', title: 'Alaaka Loova', artist: 'Sai Abhyankkar', album: 'OM', singer: 'Sai Abhyankkar', language: 'Tamil', file: 'alaaka loova.mp3' },
  { id: 'track-12', title: 'Iraivaa', artist: 'Yuvan Shankar Raja', album: 'Dragon', singer: 'Yuvan Shankar Raja', language: 'Tamil', file: 'iraivaa.mp3' },
  { id: 'track-13', title: 'Rathinamo', artist: 'Saurav Srisan', album: 'Album', singer: 'Saurav Srisan', language: 'Tamil', file: 'rathinamo.mp3' },
  { id: 'track-14', title: 'Hey Suzhali', artist: 'Vijaynarain', album: 'Kodi', singer: 'Vijaynarain', language: 'Tamil', file: 'hey suzhali.mp3' },
  { id: 'track-15', title: 'Mundhinam Paarthene', artist: 'Naresh Iyer', album: 'Vaaranam Aayiram', singer: 'Naresh Iyer', language: 'Tamil', file: 'mundhinam paarthene.mp3' },
  { id: 'track-16', title: 'Pookal Pookum Tharunam', artist: 'Roop Kumar Rathod', album: 'Madharasapattinam', singer: 'Roop Kumar Rathod', language: 'Tamil', file: 'pookal pookum tharunam.mp3' },
  { id: 'track-17', title: 'Idhazhin Oram', artist: 'Anirudh Ravichander', album: '3', singer: 'Anirudh', language: 'Tamil', file: 'idhazhin oram.mp3' },
  { id: 'track-18', title: 'Innum Konjam Neram', artist: 'Vijay Prakash', album: 'Maryan', singer: 'Vijay Prakash', language: 'Tamil', file: 'inum konja naeram.mp3' },
  { id: 'track-19', title: 'Aathaadi Aathaadi', artist: 'Bhavatharini', album: 'Anegan', singer: 'Bhavatharini', language: 'Tamil', file: 'aathaadi aathaadi.mp3' },
  { id: 'track-20', title: 'Adiye Azhage', artist: 'Sean Roldan', album: 'Oru Naal Koothu', singer: 'Sean Roldan', language: 'Tamil', file: 'adiyae azhage.mp3' },
  { id: 'track-21', title: 'Kanave Kanave', artist: 'Anirudh Ravichander', album: 'David', singer: 'Anirudh', language: 'Tamil', file: 'kanave kanave.mp3' },
  { id: 'track-22', title: 'Kannana Kanne', artist: 'Sean Roldan', album: 'Naanum Rowdy Dhaan', singer: 'Sean Roldan', language: 'Tamil', file: 'kannana kanne.mp3' },
  { id: 'track-23', title: 'Vinmeen Vidhaiyil', artist: 'Abhay Jodhpurkar', album: 'Thegidi', singer: 'Abhay Jodhpurkar', language: 'Tamil', file: 'vinmeen vidhaiyil.mp3' },
  { id: 'track-24', title: 'Yaaro Ivan', artist: 'G. V. Prakash Kumar', album: 'Udhayam NH4', singer: 'G. V. Prakash', language: 'Tamil', file: 'yaaro ivan.mp3' },
  { id: 'track-25', title: 'Yaar Indha Saalai Oram', artist: 'G. V. Prakash Kumar', album: 'Thalaivaa', singer: 'G. V. Prakash', language: 'Tamil', file: 'yaar indha saalai oram.mp3' },
  { id: 'track-26', title: 'Kangal Irandal', artist: 'Bellie Raj', album: 'Subramaniapuram', singer: 'Bellie Raj', language: 'Tamil', file: 'kangal irandal.mp3' },
  { id: 'track-27', title: 'Oru Vetkam Varudhe', artist: 'Naresh Iyer', album: 'Pasanga', singer: 'Naresh Iyer', language: 'Tamil', file: 'oru vetkam varudhe.mp3' },
  { id: 'track-28', title: 'Ava Enna Thedi Vandha Anjala', artist: 'Karthik', album: 'Vaaranam Aayiram', singer: 'Karthik', language: 'Tamil', file: 'ava enna enna thedi vandha.mp3' },
  { id: 'track-29', title: 'Udhungada Sangu', artist: 'Anirudh Ravichander', album: 'VIP', singer: 'Anirudh', language: 'Tamil', file: 'uthungada sangu.mp3' },
  { id: 'track-30', title: 'Local Boys', artist: 'Anirudh Ravichander', album: 'Ethir Neechal', singer: 'Anirudh', language: 'Tamil', file: 'local boys.mp3' },
  { id: 'track-31', title: 'Aambalaikum Pombalaikum', artist: 'Krishnaraj', album: 'Kazhugu', singer: 'Krishnaraj', language: 'Tamil', file: 'aambalaikum pombalaikum.mp3' },
  { id: 'track-32', title: 'Venaam Machaan', artist: 'Naresh Iyer', album: 'Oru Kal Oru Kannadi', singer: 'Naresh Iyer', language: 'Tamil', file: 'venaam machaa venaam.mp3' },
  { id: 'track-33', title: 'Uyire Uyire Piriyadhey', artist: 'Sagar', album: 'Santhosh Subramanian', singer: 'Sagar', language: 'Tamil', file: 'uyire uyire.mp3' },
  { id: 'track-34', title: 'Ennai Kollathey', artist: 'Kumaresh Kamalakannan', album: 'Single', singer: 'Kumaresh Kamalakannan', language: 'Tamil', file: 'Ennai kollathey.mp3' },
  { id: 'track-35', title: 'Marappathillai Nenje', artist: 'Sudharshan Ashok', album: 'Oh My Kadavule', singer: 'Sudharshan Ashok', language: 'Tamil', file: 'marappathillai nenje.mp3' },
  { id: 'track-36', title: 'Po Nee Po', artist: 'Anirudh Ravichander', album: '3', singer: 'Anirudh', language: 'Tamil', file: 'po nee po.mp3' },
  { id: 'track-37', title: 'Thodu Vaanam', artist: 'Hariharan', album: 'Anegan', singer: 'Hariharan', language: 'Tamil', file: 'thodu vaanam.mp3' },
  { id: 'track-38', title: 'Venmathi Venmathiye', artist: 'Roop Kumar Rathod', album: 'Minnale', singer: 'Roop Kumar Rathod', language: 'Tamil', file: 'venmathi venmathiye.mp3' },
  { id: 'track-39', title: 'Mudhal Nee Mudivum Nee', artist: 'Sid Sriram', album: 'Mudhal Nee Mudivum Nee', singer: 'Sid Sriram', language: 'Tamil', file: 'Mudhal neee mudivum nee.mp3' },
  { id: 'track-40', title: 'Adiyae Ivale', artist: 'Anthony Daasan', album: 'Romeo Juliet', singer: 'Anthony Daasan', language: 'Tamil', file: 'adiyae adiyae ivale.mp3' },
  { id: 'track-41', title: 'Otha Sollala', artist: 'Velmurugan', album: 'Aadukalam', singer: 'Velmurugan', language: 'Tamil', file: 'otha sollala.mp3' },
  { id: 'track-42', title: 'Pesamale', artist: 'Siri Xander', album: 'Single', singer: 'Siri Xander', language: 'Tamil', file: 'pesamale.mp3' },
  { id: 'track-43', title: 'Danga Maari Oothari', artist: 'Dhanush', album: 'Anegan', singer: 'Dhanush', language: 'Tamil', file: 'danga maari oothari.mp3' },
  { id: 'track-44', title: 'Un Vizhigalil', artist: 'Anirudh Ravichander', album: 'Maan Karate', singer: 'Anirudh', language: 'Tamil', file: 'un vizhigalil.mp3' },
  { id: 'track-45', title: 'Velicha Poove', artist: 'Mohit Chauhan', album: 'Ethir Neechal', singer: 'Mohit Chauhan', language: 'Tamil', file: 'velicha poove.mp3' },
  { id: 'track-46', title: 'Pirai Thedum Iravilae', artist: 'G. V. Prakash Kumar', album: 'Mayakkam Enna', singer: 'G. V. Prakash', language: 'Tamil', file: 'pirai thaedum.mp3' },
  { id: 'track-47', title: 'Theethiriyaai', artist: 'Sid Sriram', album: 'Brahmastra', singer: 'Sid Sriram', language: 'Tamil', file: 'theethiriyai.mp3' },
  { id: 'track-48', title: 'Tum Hi Ho', artist: 'Arijit Singh', album: 'Aashiqui 2', singer: 'Arijit Singh', language: 'Hindi', file: 'tum hi ho.mp3' },
  { id: 'track-49', title: 'Saree Ke Fall Sa', artist: 'Nakash Aziz', album: 'R... Rajkumar', singer: 'Nakash Aziz', language: 'Hindi', file: 'saree ke fal sa.mp3' },
  { id: 'track-50', title: 'Premalo', artist: 'Anurag Kulkarni', album: 'Court', singer: 'Anurag Kulkarni', language: 'Telugu', file: 'premalo.mp3' },
  { id: 'track-51', title: 'Kadhaipoma', artist: 'Sid Sriram', album: 'Oh My Kadavule', singer: 'Sid Sriram', language: 'Tamil', file: 'kadhaipomaa.mp3' },
  { id: 'track-52', title: 'Epadi Vandhayo', artist: 'Chinmayi', album: 'Aaromaley', singer: 'Chinmayi', language: 'Tamil', file: 'epadi vandhayo.mp3' },
  { id: 'track-53', title: 'Vaa Senthaazhini', artist: 'Sid Sriram', album: 'Adiye', singer: 'Sid Sriram', language: 'Tamil', file: 'vaa senthaazhinii.mp3' },
  { id: 'track-54', title: 'Sidu Sidu', artist: 'Kapil Kapilan', album: 'Romeo', singer: 'Kapil Kapilan', language: 'Tamil', file: 'Sidu sidu.mp3' }
];

const PALETTE = [
  '#ff2e7e', '#ec4899', '#f43f5e', '#d946ef',
  '#a855f7', '#fb7185', '#f97316', '#0ea5e9'
];

const SONGS = [...FEATURED_SPECIAL_SONGS, ...CASUAL_SONGS].map((song, idx) => ({
  ...song,
  index: idx + 1,
  src: buildSongSrc(song.file),
  accent: song.accent || PALETTE[idx % PALETTE.length],
  featured: Boolean(song.featured),
  isSpecial: Boolean(song.isSpecial)
}));
