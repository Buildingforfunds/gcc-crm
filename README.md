# Gai Custom Construction CRM: on-device version

Every record and photo is stored **in the browser on the phone or computer you're using**. Nothing is sent to a server, and no one else can see the data unless you hand them a backup file or share a sync folder with them.

## 1. Put the app files somewhere your devices can open
The app is a folder of files: index.html, the .js and .css files, and the icons. The web address only delivers those app files. Your CRM data never goes to it.

- **Phones and tablets (needed):** upload the folder to any website host that uses https. For example:
  - a subfolder of your own site, such as `gaicustomconstruction.com/crm/`
  - a free static host such as Netlify Drop: drag the folder onto app.netlify.com/drop
- **Computer only:** you can also double-click `index.html` and use it in Chrome or Edge. The hosted address is still better, because it works offline and can be installed as an app.

## 2. Install it on each device
- **iPhone / iPad (Safari):** open the address, tap **Share → Add to Home Screen**, then always open the CRM from that icon. If you skip this, Safari can erase website data after about 7 days without a visit.
- **Android (Chrome):** open the address, then tap **⋮ → Install app** (or **Add to Home screen**).
- **Mac / Windows (Chrome or Edge):** open the address, then click the install icon in the address bar.

On first open, enter your name and choose **Start with sample data** or **Start empty**.

## 3. Keep a backup, because the data lives only on this device
If a device is lost, reset, or its browser data is cleared, the records on it are gone unless you have a backup. The CRM shows a reminder if you haven't backed up in 7 days.

- **Back up now** (Settings, or Device for non-admins) saves a single file containing all records and photos. On a phone, choose **Save to Files** and put it in iCloud Drive, OneDrive or Google Drive.
- **Restore / merge a backup:**
  - **Merge** keeps the newest version of each record from both the device and the file. Use it to bring two devices up to date.
  - **Replace** makes the device an exact copy of the file.

## 4. Moving data between your phone and computer
- **Phone ⇄ anything:** back up on one device, then **Restore → Merge** on the other. Repeat in the other direction when both have changes.
- **Computers (Chrome or Edge):** in Settings, choose **Connect a sync folder…** and pick a folder inside iCloud Drive, OneDrive, Dropbox or Google Drive.
  - The CRM writes `gcc-crm-data.json` and a `photos` folder there a few seconds after each change.
  - Every 2 minutes it reads changes made by other computers connected to the same folder.
  - After a browser restart, click **Reconnect folder** once.
  - Phones can't use folder sync: browsers on phones don't allow it.
- If the same record is edited on two devices between syncs, the later edit wins.

## 5. Teammates
Each person's device holds its own copy. To set up a teammate:

1. Add them in **Settings → Team**.
2. Give them a backup (or the sync folder).
3. On their device, they choose **Restore from a backup file**, then pick their name under **Who uses this device?**

Roles change what each person sees, but they are not a security barrier: anyone holding a backup file can read everything in it. Store backups somewhere private.

## Limits
- **No live sharing.** Changes reach other devices only through a backup file or the sync folder.
- **No public website form.** The inquiry form (`#inquire`) saves to the device it is opened on, so it suits a showroom or home-show tablet, not your public website.
- **Storage space.** Photos are resized to about 1,800 px before saving. Browsers usually allow several GB, and Settings shows how much is used.
- **Private browsing windows** don't keep data. Use a normal window or the installed app.
- **Deleting a record** reaches other devices through the sync folder or a Merge restore. **Replace** removes anything not in the backup file.

## Real Estate side
Use the **Construction | Real Estate** switch at the top of the screen. Contacts are shared by both sides; everything else is separate. The header turns navy on the Real Estate side.

- **My Day:** new leads to contact, contract deadlines in the next 7 days, overdue and due-today follow-ups, offers awaiting a response, upcoming showings and open houses (plus past ones missing feedback), and closings in the next 30 days.
- **Deals:** buyers, sellers, investors and leases on a board from New Lead → Consultation → Searching / Listed → Offer → Under Contract → Closed. A deal can be put On hold (with a follow-up date) or marked Lost (with a reason). Each deal has tabs for Timeline, People (co-buyers, lender, escrow, other agent), Search & property, Showings, Offers, Transaction and Files.
- **Listings:** your listings and properties your buyers are looking at, with photos, days on market, showings and offers. Adding a seller with an address creates the listing automatically.
- **Offers:** choosing **Mutual acceptance** moves the buyer and seller deals to Under Contract, marks the listing Pending, rejects the other open offers, and sets key dates from the offer's contingencies. You can edit those dates afterwards.
- **Transaction:** key dates, with a "met" checkbox for each, plus an 11-item closing checklist. **Record closing** saves the final price and commission and marks the listing Sold.
- **Construction tie-in:** for buyers who plan to remodel, and for closed buyer deals, **Start construction project** creates a Construction opportunity for the same client. The two records link to each other, and Real Estate reports count these referrals.
- **Reports:** new leads, active and under-contract volume, closed volume, commission earned (GCI), days on market, sale-to-list ratio, conversion by lead source, and reasons deals were lost.

Production users see only the Construction side.
