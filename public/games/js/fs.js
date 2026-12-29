// Virtual C:\ filesystem persisted in localStorage with late-90s hidden notes & secrets
window.TT99FS = (function () {
  const STORAGE_KEY = "tt99_fs_v1";
  const DEFAULT_FILES = [
  {
    "path": "C:\\My Documents\\Y2K_Prep_Checklist.txt",
    "type": "txt",
    "content": "Y2K SURVIVAL CHECKLIST (UPDATED DEC 28, 1999)\n=============================================\n[x] 12 gallons of bottled water in the basement\n[x] 48 cans of Campbell's soup & Chef Boyardee\n[x] Extra D batteries for the boombox & flashlight\n[x] Print out bank statements BEFORE midnight Dec 31!!\n[x] Back up school report & AIM buddy list onto 3.5\" floppy disks\n[ ] Remind Dad NOT to leave the PC turned on at 11:59 PM\n[ ] Stock up on Surge soda and Dunkaroos\n\nNote: If the toaster stops working on Jan 1, 2000, we're moving to the cabin."
  },
  {
    "path": "C:\\My Documents\\Blockbuster_Late_Fee.txt",
    "type": "txt",
    "content": "BLOCKBUSTER VIDEO — OVERDUE REMINDER\n====================================\nMember #: 4829-1999-MI\nStore: Sterling Heights Plaza\n\nItems still out:\n - The Matrix (VHS) — 4 days late ($12.00)\n - Toy Story 2 (VHS) — 2 days late ($6.00)\n - N64 GoldenEye 007 — RETURN TOMORROW OR ELSE\n\nBE KIND, PLEASE REWIND! ($1.00 rewind fee applies)"
  },
  {
    "path": "C:\\My Documents\\Mix_CD_Tracklist_99.txt",
    "type": "txt",
    "content": "ULTIMATE 1999 MIX CD (74 MIN / 650 MB CD-R)\n===========================================\nBurn speed: 2x (DO NOT MOVE THE MOUSE OR IT WILL BUFFER UNDERRUN!!)\n\n01. Backstreet Boys - I Want It That Way\n02. Britney Spears - ...Baby One More Time\n03. TLC - No Scrubs\n04. Smash Mouth - All Star\n05. Blink-182 - All The Small Things\n06. Eiffel 65 - Blue (Da Ba Dee)\n07. Santana ft. Rob Thomas - Smooth\n08. NSYNC - Tearin' Up My Heart\n09. Shania Twain - Man! I Feel Like a Woman!\n10. Lou Bega - Mambo No. 5\n11. Cher - Believe\n12. Will Smith - Wild Wild West\n\nDownloaded via Napster @ 4.2 KB/sec (took 38 minutes per song!)."
  },
  {
    "path": "C:\\My Documents\\Beanie_Baby_Investment.txt",
    "type": "txt",
    "content": "BEANIE BABY RETIREMENT PORTFOLIO (1999)\n=======================================\nDO NOT REMOVE THE HEART TAG PROTECTORS!!\n\n- Princess Diana Bear (1st Ed, PVC pellets) .... Est. 2010 value: $15,000?!\n- Patti the Platypus ........................... Mint w/ tag\n- Peanut the Royal Blue Elephant ............... KEEP IN PLASTIC CASE\n- Erin the St. Patrick's Bear .................. Still in box\n- Peace Bear (tie-dye) ......................... Future college fund\n\nMom says we're gonna be millionaires by 2005."
  },
  {
    "path": "C:\\My Documents\\Secret_Stash\\1999_Time_Capsule.txt",
    "type": "txt",
    "hidden": true,
    "password": "TAMAGOTCHI",
    "hint": "My favorite pocket digital pet from 1998 (all caps or lowercase works!)",
    "content": "*** SECRET 1999 TIME CAPSULE — UNLOCKED! ***\n============================================\nDear Future Me (reading this in the 2020s?!):\n\nIf you're reading this, Y2K didn't end the world!\nDo we have flying cars yet? Do people still use AIM away messages\nwith deep song lyrics so their crush notices them?\n\nRemember these things from December 1999:\n- Waiting 20 minutes for one picture to load on 56k dial-up\n- Blowing into game cartridges so they boot on the first try\n- Passing folded paper notes in the hallway\n- Spending all Saturday afternoon building a giant house in The Sims\n  (and forgetting to buy a smoke alarm...)\n\nYou found the hidden folder AND cracked the diary clue.\nWelcome back to 1999! — Past You"
  },
  {
    "path": "C:\\My Documents\\Secret_Stash\\DialUp_House_Rules.txt",
    "type": "txt",
    "hidden": true,
    "content": "OFFICIAL HOUSE DIAL-UP INTERNET RULES\n=====================================\n1. ALWAYS yell \"IS ANYONE USING THE PHONE?\" before connecting to AOL.\n2. If you pick up the kitchen phone while I'm at 94% of a download,\n   you owe me $5 and a trip to Taco Bell.\n3. No tying up the phone line after 7:00 PM in case Grandma calls.\n4. That screeching modem noise is the sound of the future."
  },
  {
    "path": "C:\\Windows\\README_98.txt",
    "type": "txt",
    "content": "Microsoft Windows 98 — Time Travel Edition\n==========================================\nWelcome to your late-90s PC!\n- Open Paint to draw and save artwork to C:\\My Documents\\Pictures\n- Open File Explorer -> View -> Show Hidden Files to uncover secrets\n- Open D:\\ (CD-ROM Drive) to upload and play real DOS PC games!"
  },
  {
    "path": "RECYCLE\\DO_NOT_READ_Diary_99.txt",
    "type": "txt",
    "content": "DEC 27, 1999 — TOP SECRET DIARY (THROWN AWAY SO NOBODY FINDS IT)\n=================================================================\nOkay, I hid my Time Capsule in C:\\My Documents\\Secret_Stash\\\nand turned on the Hidden attribute so nobody sees it unless they\nclick \"Show Hidden Files\" in File Explorer!\n\nJust in case I forget my password for 1999_Time_Capsule.txt:\nIt's the name of the little keychain digital pet I kept feeding\nunder my desk in 1998 -> T A M A G O T C H I\n\nP.S. Do NOT read FW_FW_FW_Chain_Email.txt unless you want 7 years\nof bad luck."
  },
  {
    "path": "RECYCLE\\FW_FW_FW_Chain_Email.txt",
    "type": "txt",
    "content": "From: CoolSkater99@hotmail.com\nSubject: FW: FW: FW: FW: SEND THIS TO 10 FRIENDS IN 5 MINUTES!!\n\nIF YOU DO NOT FORWARD THIS EMAIL TO 10 PEOPLE ON YOUR BUDDY LIST\nBEFORE MIDNIGHT, YOUR COMPUTER MOUSE BALL WILL GET DUSTY FOREVER\nAND BILL GATES WILL NOT SEND YOU $5,000!!\n\nForwarding works!! My cousin's friend did it and found a holographic\nCharizard the very next day!!"
  }
];
  let files = [];

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          files = parsed;
          return;
        }
      }
    } catch (e) {}
    files = JSON.parse(JSON.stringify(DEFAULT_FILES));
    save();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
    } catch (e) {
      console.warn("localStorage quota exceeded:", e);
    }
  }

  function normalizeDir(dir) {
    if (!dir) return "C:\\";
    if (dir === "RECYCLE") return "RECYCLE";
    if (dir === "D:\\") return "D:\\";
    return dir.replace(/\\+$/, "") || "C:\\";
  }

  function getDir(path) {
    const idx = path.lastIndexOf("\\");
    if (idx < 0) return "C:\\";
    const d = path.slice(0, idx);
    return d === "C:" ? "C:\\" : d;
  }

  function getName(path) {
    const idx = path.lastIndexOf("\\");
    return idx < 0 ? path : path.slice(idx + 1);
  }

  function listDir(dir, showHidden) {
    const norm = normalizeDir(dir);
    const folders = [];
    const items = [];

    if (norm === "C:\\") {
      folders.push({ name: "My Documents", path: "C:\\My Documents", hidden: false });
      folders.push({ name: "Windows", path: "C:\\Windows", hidden: false });
    } else if (norm === "C:\\My Documents") {
      folders.push({ name: "Pictures", path: "C:\\My Documents\\Pictures", hidden: false });
      if (showHidden) {
        folders.push({ name: "Secret_Stash", path: "C:\\My Documents\\Secret_Stash", hidden: true });
      }
    }

    files.forEach(function (f) {
      if (getDir(f.path) === norm) {
        if (f.hidden && !showHidden) return;
        items.push(f);
      }
    });

    return { folders, files: items };
  }

  function getFile(path) {
    return files.find(function (f) { return f.path.toLowerCase() === path.toLowerCase(); }) || null;
  }

  function writeFile(path, type, content, extra) {
    const existing = getFile(path);
    if (existing) {
      existing.content = content;
      existing.type = type;
      if (extra) Object.assign(existing, extra);
    } else {
      files.push(Object.assign({ path, type, content }, extra || {}));
    }
    save();
    window.dispatchEvent(new CustomEvent("tt99-fs-change", { detail: { path } }));
  }

  function deleteFile(path) {
    files = files.filter(function (f) { return f.path.toLowerCase() !== path.toLowerCase(); });
    save();
    window.dispatchEvent(new CustomEvent("tt99-fs-change", { detail: { path } }));
  }

  load();

  return { listDir, getFile, writeFile, deleteFile, getName, getDir };
})();
