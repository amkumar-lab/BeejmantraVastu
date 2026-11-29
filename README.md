# Beejmantra Vastu Companion

Dr Gaurav Shukla's 9-zone Beejmantra Vastu method as a web app: home setup, zone diagnosis and the priority score out of 9.

## Files

- `index.html`: the app
- `kundali-engine.js`: chart engine shared with Kundali Studio (Lahiri ayanamsa, Vimshottari dasha)
- `data/transits.json`: Saturn, Jupiter and Rahu sign changes, 2025–2050

## Put it on GitHub Pages

1. On github.com, create a new repository, for example `vastu-companion`. Free accounts need it to be **Public** for Pages.
2. Click **Add file → Upload files** and drag in all three items, keeping the `data` folder.
3. Go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After a minute the site is live at `https://YOUR-USERNAME.github.io/vastu-companion/`.

Open that link in Chrome on the phone. The compass starts by itself on Android (on iPhone, tap **Use live compass** and allow motion access), follows the phone, and shows **Locked** once the phone is held flat and still.

## Notes

- Data is saved in each phone's own browser. Use **Copy backup** on the Setup page to keep or move it.
- The **AI object check** only works inside Claude. On GitHub Pages it is hidden until a small backend holding an AI key is added; never put an API key in these files.
- Check one or two birth charts against a trusted kundali tool before relying on the calculator.
