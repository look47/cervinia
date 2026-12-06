let offset = 0, checkIn = null, checkOut = null, ad = 2, ch = 0, currentIndex = 0;
let currentLang = localStorage.getItem('cervinia_lang') || 'it';
let bookedDates = [];
let availabilityLoaded = false;
const photos = ['foto1.webp', 'foto2.webp', 'foto3.webp', 'foto4.webp', 'foto5.webp', 'foto6.webp', 'bagno.jpg', 'cameretta.jpg', 'photo_2025-01-21_19-57-44.jpg', 'pista.jpg'];

function renderCalendar() {
    const container = document.getElementById("calendar-render");
    if(!container) return;
    container.innerHTML = "";
    container.classList.toggle("sync-error", !availabilityLoaded);
    const now = new Date();
    for(let m=0; m<2; m++) {
        const date = new Date(now.getFullYear(), now.getMonth() + offset + m, 1);
        const name = date.toLocaleString(currentLang==='it'?'it-IT':'en-US', {month:'long', year:'numeric'});
        let html = `<div><div style="text-align:center; color:var(--accent); font-weight:800; margin-bottom:10px;">${name.toUpperCase()}</div><div class="cal-grid">`;
        const heads = currentLang==='it'?["L","M","M","G","V","S","D"]:["M","T","W","T","F","S","S"];
        heads.forEach(h => html += `<div style="text-align:center; font-size:10px; opacity:0.5;">${h}</div>`);
        let startShift = (new Date(date.getFullYear(), date.getMonth(), 1).getDay() + 6) % 7; 
        for(let i=0; i<startShift; i++) html += `<div></div>`;
        const total = new Date(date.getFullYear(), date.getMonth()+1, 0).getDate();
        for(let d=1; d<=total; d++) {
            const dayStr = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
            const isB = bookedDates.includes(dayStr), isS = (checkIn===dayStr || checkOut===dayStr), inR = (checkIn && checkOut && dayStr > checkIn && dayStr < checkOut);
            html += `<div class="cal-day ${isB?'booked':''} ${isS?'selected':''} ${inR?'range':''}" onclick="handleDate('${dayStr}', ${isB})">${d}</div>`;
        }
        container.innerHTML += html + `</div></div>`;
    }
}

async function syncBookedDates() {
    const status = document.getElementById("calendar-status");
    availabilityLoaded = false;
    bookedDates = [];
    if (status) status.textContent = currentLang === "it" ? "Lettura disponibilità…" : "Loading availability…";
    renderCalendar();

    try {
        const res = await fetch(APP_CONFIG.googleSheetUrl, { cache: "no-store" });
        if (!res.ok) throw new Error("CSV request failed: " + res.status);
        const csv = await res.text();
        if (!csv.trim() || /^\s*#(?:VALUE!|REF!|N\/A|NAME\?)/im.test(csv)) {
            throw new Error("The published sheet is empty or contains a spreadsheet error");
        }

        const rows = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map(parseCsvRow);
        const blocked = [];
        for (const cols of rows.slice(1)) {
            const start = parseSheetDate(cols[0] || "");
            const end = parseSheetDate(cols[1] || "");
            if (!start && !end) continue;
            if (!start || !end || end < start) throw new Error("Invalid date range in published sheet");

            const cursor = new Date(start);
            while (cursor < end) {
                const day = String(cursor.getDate()).padStart(2, "0");
                const month = String(cursor.getMonth() + 1).padStart(2, "0");
                blocked.push(cursor.getFullYear() + "-" + month + "-" + day);
                cursor.setDate(cursor.getDate() + 1);
            }
        }

        bookedDates = [...new Set(blocked)];
        availabilityLoaded = true;
        if (status) status.textContent = currentLang === "it" ? "Disponibilità aggiornata dal foglio." : "Availability updated from the sheet.";
    } catch (error) {
        availabilityLoaded = false;
        bookedDates = [];
        console.error("Could not sync availability", error);
        if (status) status.textContent = currentLang === "it"
            ? "Calendario non aggiornato: controlla il link CSV pubblicato del foglio."
            : "Calendar not updated: check the sheet's published CSV link.";
    }
    renderCalendar();
}

function parseCsvRow(row) {
    const cells = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (char === '"') {
            if (quoted && row[i + 1] === '"') {
                cell += '"';
                i++;
            } else {
                quoted = !quoted;
            }
        } else if (char === "," && !quoted) {
            cells.push(cell.trim());
            cell = "";
        } else {
            cell += char;
        }
    }
    cells.push(cell.trim());
    return cells;
}

function parseSheetDate(value) {
    const text = value.replace(/^"|"$/g, "").trim();
    if (!text || /^#(?:VALUE!|REF!|N\/A|NAME\?)/i.test(text)) return null;

    let year;
    let month;
    let day;
    let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (match) {
        year = Number(match[1]);
        month = Number(match[2]);
        day = Number(match[3]);
    } else if ((match = text.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2}|\d{4})$/))) {
        day = Number(match[1]);
        month = Number(match[2]);
        year = Number(match[3]);
        if (year < 100) year += 2000;
    } else if (/^\d{4,5}$/.test(text)) {
        const serial = Number(text);
        return new Date(1899, 11, 30 + serial, 12, 0, 0);
    } else {
        return null;
    }

    const date = new Date(year, month - 1, day, 12, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
}

function setLanguage(l) {
    currentLang = l; localStorage.setItem('cervinia_lang', l); document.documentElement.lang = l;
    document.querySelectorAll('.month-shift').forEach((button, index) => button.setAttribute('aria-label', l === 'it' ? (index === 0 ? 'Mese precedente' : 'Mese successivo') : (index === 0 ? 'Previous month' : 'Next month')));
    document.querySelectorAll('.lang-txt').forEach(el => el.innerText = el.getAttribute(`data-${l}`));
    document.querySelectorAll('[data-placeholder-it]').forEach(el => { el.placeholder = el.getAttribute(`data-placeholder-${l}`); });
    const calendarStatus = document.getElementById("calendar-status");
    if (calendarStatus && !availabilityLoaded) calendarStatus.textContent = l === "it"
        ? "Calendario non aggiornato: controlla il link CSV pubblicato del foglio."
        : "Calendar not updated: check the sheet's published CSV link.";
    const itF = document.getElementById('lang-it'), enF = document.getElementById('lang-en');
    if(itF && enF) { itF.classList.toggle('active', l === 'it'); enF.classList.toggle('active', l === 'en'); }
    renderCalendar(); updatePrice();
}

function setGuests(t, v) {
    if (v === 1 && (ad + ch) >= 6) return alert("Max 6 ospiti totali");
    if (t === 'ad') ad = Math.max(1, Math.min(6, ad + v));
    else ch = Math.max(0, Math.min(5, ch + v));
    document.getElementById("valAd").innerText = ad;
    document.getElementById("valCh").innerText = ch;
    updatePrice();
}

function handleDate(d, isB) {
    if (!availabilityLoaded) {
        const status = document.getElementById("calendar-status");
        if (status) status.textContent = currentLang === "it"
            ? "Date non selezionabili finché il calendario non si aggiorna."
            : "Dates can't be selected until the calendar updates.";
        return;
    }
    if (isB) return;
    if (!checkIn || checkOut) {
        checkIn = d;
        checkOut = null;
    } else if (d < checkIn) {
        checkIn = d;
    } else {
        checkOut = d;
    }
    renderCalendar();
    updatePrice();
}

function updatePrice() {
    const pNew = document.getElementById("totalPrice"); if(!pNew || !checkIn || !checkOut) return;
    const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / (1000*60*60*24));
    let daily = (new Date(checkIn).getMonth() >= 10 || new Date(checkIn).getMonth() <= 3) ? APP_CONFIG.prices.winter : APP_CONFIG.prices.standard;
    let total = nights * daily * (APP_CONFIG.markup[ad] || 1) * (1 + (ch * APP_CONFIG.childExtra));
    pNew.innerText = total.toFixed(0) + "€"; const depositTxt = document.getElementById("depositTxt"); if (depositTxt) depositTxt.innerText = Math.round(total * 0.3).toFixed(0) + "€";
    document.getElementById("oldPrice").innerText = (total * APP_CONFIG.marketingMultiplier).toFixed(0) + "€";
}

function openLightbox(i) { 
    if (i >= photos.length) return; 
    currentIndex = i; 
    document.getElementById("lbImg").src = photos[i]; 
    document.getElementById("lightbox").style.display = "flex"; 
    document.body.style.overflow = "hidden";
}

function closeLightbox() { 
    document.getElementById("lightbox").style.display = "none"; 
    document.body.style.overflow = "";
}

function nextPhoto() {
    currentIndex = (currentIndex + 1) % photos.length;
    document.getElementById("lbImg").src = photos[currentIndex];
}

function prevPhoto() {
    currentIndex = (currentIndex - 1 + photos.length) % photos.length;
    document.getElementById("lbImg").src = photos[currentIndex];
}

document.addEventListener('keydown', (e) => {
    if (e.target.matches('.gallery-photo') && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        e.target.click();
    }
    const lightbox = document.getElementById("lightbox");
    if (lightbox.style.display === "flex") {
        if (e.key === "Escape") closeLightbox();
        if (e.key === "ArrowRight") nextPhoto();
        if (e.key === "ArrowLeft") prevPhoto();
    }
});
function shiftMonth(d) { offset += d; renderCalendar(); }

function confirmBooking() {
    const fName = document.getElementById("fName").value.trim();
    const fSurname = document.getElementById("fSurname").value.trim();
    const fPhone = document.getElementById("fPhone").value.trim();

    if (!availabilityLoaded) {
        alert(currentLang === "it"
            ? "Il calendario non è aggiornato. Riprova tra poco."
            : "The calendar hasn't updated yet. Please try again shortly.");
        return;
    }
    if (!checkIn || !checkOut) {
        alert(currentLang === "it" ? "Seleziona le date del soggiorno" : "Please select your stay dates");
        return;
    }
    if (!fName || !fSurname || !fPhone) {
        alert(currentLang === "it"
            ? "Inserisci nome, cognome e numero di telefono."
            : "Please enter your first name, last name, and phone number.");
        return;
    }
    if (!/^[+]?[\d\s\-()]{8,20}$/.test(fPhone)) {
        alert(currentLang === "it" ? "Inserisci un numero di telefono valido." : "Please enter a valid phone number.");
        return;
    }

    const locale = currentLang === "it" ? "it-IT" : "en-GB";
    const formatDate = value => new Date(value + "T12:00:00").toLocaleDateString(locale); const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / 86400000); const estimatedTotal = Number(document.getElementById("totalPrice").innerText.replace(/[^0-9]/g, "")); const estimatedDeposit = Math.round(estimatedTotal * 0.3); const formatMoney = amount => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);
    const message = currentLang === "it"
        ? `Ciao, vorrei chiedere la disponibilità per il Rododendro Ski Home a Cervinia.

Check-in: ${formatDate(checkIn)}
Check-out: ${formatDate(checkOut)} (${nights} notti)
Ospiti: ${ad} adulti e ${ch} bambini
Prezzo totale stimato: ${formatMoney(estimatedTotal)}
Acconto 30% stimato: ${formatMoney(estimatedDeposit)}
Disponibilità e importo finali da confermare.
Nome: ${fName} ${fSurname}
Telefono: ${fPhone}

Potete confermarmi disponibilità e prezzo? Grazie.`
        : `Hello, I'd like to ask about availability at Rododendro Ski Home in Cervinia.

Check-in: ${formatDate(checkIn)}
Check-out: ${formatDate(checkOut)} (${nights} nights)
Guests: ${ad} adults and ${ch} children
Estimated total: ${formatMoney(estimatedTotal)}
Estimated 30% deposit: ${formatMoney(estimatedDeposit)}
Availability and final price subject to confirmation.
Name: ${fName} ${fSurname}
Phone: ${fPhone}

Could you confirm availability and the price? Thank you.`;

    const whatsappUrl = "https://wa.me/393479612836?text=" + encodeURIComponent(message);
    const whatsappWindow = window.open(whatsappUrl, "_blank");
    if (!whatsappWindow) window.location.href = whatsappUrl;
}

document.addEventListener('DOMContentLoaded', () => { setLanguage(currentLang); syncBookedDates(); });
