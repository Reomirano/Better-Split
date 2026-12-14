// --- FUNKCIJE ---
function ocistiRacun(racunStr) {
    const samoCifre = String(racunStr).replace(/\D/g, '');
    
    if (samoCifre.length > 5 && samoCifre.length < 18) {
        const kodBanke = samoCifre.slice(0, 3);
        const kontrolniBroj = samoCifre.slice(-2);
        const partijaRacuna = samoCifre.slice(3, -2);
        
        const partijaSaNulam = partijaRacuna.padStart(13, '0');
        
        return `${kodBanke}${partijaSaNulam}${kontrolniBroj}`;
    }
    
    return samoCifre.padStart(18, '0');
}

function formatirajZaPrikaz(racun18Cifara) {
    if (racun18Cifara.length === 18) {
        return `${racun18Cifara.slice(0, 3)}-${racun18Cifara.slice(3, -2)}-${racun18Cifara.slice(-2)}`;
    }
    return racun18Cifara;
}

function formatirajBrojSaTackom(broj) {
    return Math.round(broj).toLocaleString('de-DE');
}

function ukloniKvacice(str) {
    return String(str)
        .replace(/č/g, 'c').replace(/Č/g, 'C')
        .replace(/ć/g, 'c').replace(/Ć/g, 'C')
        .replace(/š/g, 's').replace(/Š/g, 'S')
        .replace(/đ/g, 'dj').replace(/Đ/g, 'Dj')
        .replace(/ž/g, 'z').replace(/Ž/g, 'Z');
}

// Pomoćna funkcija za preuzimanje slike preko bloba (da radi pouzdano na mobilnim uređajima)
async function preuzmiQR(url, nazivFajla) {
    try {
        const response = await fetch(url);
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = nazivFajla;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
    } catch (err) {
        window.open(url, '_blank');
    }
}

// Pomoćna funkcija za deljenje slike QR koda (Web Share API) sa fallback-om za desktop
async function podeliQR(url, nazivFajla, tekstPoruke) {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const fajl = new File([blob], nazivFajla, { type: "image/png" });

    // Provera da li uređaj/pregledač podržava direktno deljenje slika (Viber, WA na telefonu)
    if (navigator.canShare && navigator.canShare({ files: [fajl] })) {
      await navigator.share({
        files: [fajl],
        title: "IPS QR za uplatu",
        text: tekstPoruke
      });
    } else {
      // Fallback za desktop ili pregledače bez podrške za deljenje fajlova
      const opcija = confirm(
        "Direktno slanje slike QR koda podržano je samo na mobilnim uređajima.\n\n" +
        "Klikni OK da pošalješ tekstualni podsetnik na WhatsApp (ili Cancel za preuzimanje slike)."
      );
      if (opcija) {
        window.open(`https://wa.me/?text=${encodeURIComponent(tekstPoruke)}`, "_blank");
      } else {
        preuzmiQR(url, nazivFajla);
      }
    }
  } catch (err) {
    // Ignorišemo grešku ako je korisnik sam zatvorio meni za deljenje
    if (err.name !== "AbortError") {
      console.error("Greška pri deljenju:", err);
      alert("Došlo je do greške pri deljenju. Pokušaj sa opcijom 'Sačuvaj QR'.");
    }
  }
}

// --- STANJE APLIKACIJE ---
let stanje = {
    userName: "",
    userBank: "",
    vRacun: 0,
    vDostava: 0,
    metoda: "Ravnopravno",
    brojLjudi: 2,
    clanoviUcesnici: [],
    rucniIznosi: {}
};

const KLJUC_PRIMAOC = "betterSplit_primalac_v1";

function sacuvajPrimaoca() {
  try {
    const podaci = {
      userName: stanje.userName || "",
      userBank: stanje.userBank || ""
    };
    localStorage.setItem(KLJUC_PRIMAOC, JSON.stringify(podaci));
  } catch (err) {
    console.warn("Nije moguće sačuvati podatke u localStorage:", err);
  }
}

function ucitajPrimaoca() {
  try {
    const sacuvano = localStorage.getItem(KLJUC_PRIMAOC);
    if (!sacuvano) return;

    const podaci = JSON.parse(sacuvano);

    if (typeof podaci.userName === "string") {
      stanje.userName = podaci.userName;
      inputUserName.value = podaci.userName;
    }

    if (typeof podaci.userBank === "string") {
      stanje.userBank = podaci.userBank;
      inputUserBank.value = podaci.userBank;
      azurirajValidacijuRacuna();
    }

    proveriGlavniQRUslov();
  } catch (err) {
    console.warn("Nije moguće učitati podatke iz localStorage-a:", err);
  }
}

// --- DOM ELEMENTI ---
const inputUserName = document.getElementById("userName");
const inputUserBank = document.getElementById("userBank");
const validAccountBanner = document.getElementById("validAccountBanner");
const validAccountDisplay = document.getElementById("validAccountDisplay");

const inputVRacun = document.getElementById("vRacun");
const inputVDostava = document.getElementById("vDostava");
const sumaUkupnoDisplay = document.getElementById("sumaUkupnoDisplay");

const pillBtns = document.querySelectorAll(".pill-btn");
const panelRavnopravno = document.getElementById("panelRavnopravno");
const panelRucni = document.getElementById("panelRucni");

const brojLjudiInput = document.getElementById("brojLjudi");
const infoRavnopravno = document.getElementById("infoRavnopravno");
const poOsobiDisplay = document.getElementById("poOsobiDisplay");

const novoImeInput = document.getElementById("novoImeInput");
const dostavaInfoBox = document.getElementById("dostavaInfoBox");
const dostavaPoOsobiDisplay = document.getElementById("dostavaPoOsobiDisplay");
const listaUcesnikaContainer = document.getElementById("listaUcesnikaContainer");
const statusRazlikeContainer = document.getElementById("statusRazlikeContainer");
const btnObrisiListu = document.getElementById("btnObrisiListu");

const btnGenerisiQR = document.getElementById("btnGenerisiQR");
const qrRezultatiContainer = document.getElementById("qrRezultatiContainer");

// --- EVENT LISTENERS ---
inputUserName.addEventListener("input", (e) => {
  stanje.userName = e.target.value;
  proveriGlavniQRUslov();
  sacuvajPrimaoca();
});

inputUserBank.addEventListener("input", (e) => {
  stanje.userBank = e.target.value;
  azurirajValidacijuRacuna();
  proveriGlavniQRUslov();
  sacuvajPrimaoca();
});

inputVRacun.addEventListener("input", (e) => {
    stanje.vRacun = parseFloat(e.target.value) || 0;
    osveziProracune();
});

inputVDostava.addEventListener("input", (e) => {
    stanje.vDostava = parseFloat(e.target.value) || 0;
    osveziProracune();
});

pillBtns.forEach(btn => {
    btn.addEventListener("click", (e) => {
        pillBtns.forEach(b => b.classList.remove("active"));
        e.target.classList.add("active");
        stanje.metoda = e.target.getAttribute("data-method");
        
        if (stanje.metoda === "Ravnopravno") {
            panelRavnopravno.style.display = "block";
            panelRucni.style.display = "none";
        } else {
            panelRavnopravno.style.display = "none";
            panelRucni.style.display = "block";
        }
        osveziProracune();
    });
});

brojLjudiInput.addEventListener("input", (e) => {
    stanje.brojLjudi = parseInt(e.target.value) || 1;
    osveziProracune();
});

novoImeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        const ime = novoImeInput.value.trim();
        if (ime && !stanje.clanoviUcesnici.includes(ime)) {
            stanje.clanoviUcesnici.push(ime);
            stanje.rucniIznosi[ime] = 0;
            novoImeInput.value = "";
            renderujRucneUcesnike();
            osveziProracune();
        }
    }
});

btnObrisiListu.addEventListener("click", () => {
    stanje.clanoviUcesnici = [];
    stanje.rucniIznosi = {};
    renderujRucneUcesnike();
    osveziProracune();
});

btnGenerisiQR.addEventListener("click", () => {
    generisiQRKodove();
});

// --- LOGIKA I PRIKAZ ---
function azurirajValidacijuRacuna() {
    const raw = stanje.userBank.trim();
    if (!raw) {
        validAccountBanner.style.display = "none";
        return;
    }
    const samoCifre = raw.replace(/\D/g, '');
    const cRacun = ocistiRacun(samoCifre);
    const prikaz = formatirajZaPrikaz(cRacun);
    
    validAccountDisplay.textContent = prikaz;
    validAccountBanner.style.display = "block";
}

function osveziProracune() {
    const sumaUkupno = stanje.vRacun + stanje.vDostava;
    sumaUkupnoDisplay.textContent = formatirajBrojSaTackom(sumaUkupno) + " RSD";

    let validnaPodelaFlag = false;

    if (stanje.metoda === "Ravnopravno") {
        if (stanje.brojLjudi > 1 && sumaUkupno > 0) {
            const poOsobi = sumaUkupno / stanje.brojLjudi;
            const poOsobiZaokruzeno = Math.round(poOsobi);
            poOsobiDisplay.textContent = formatirajBrojSaTackom(poOsobiZaokruzeno) + " RSD";
            infoRavnopravno.style.display = "block";
            validnaPodelaFlag = true;
        } else {
            infoRavnopravno.style.display = "none";
            validnaPodelaFlag = false;
        }
    } else {
        if (stanje.clanoviUcesnici.length > 0) {
            const brUcesnika = stanje.clanoviUcesnici.length;
            const fiksnaDostava = stanje.vDostava / brUcesnika;
            dostavaPoOsobiDisplay.textContent = formatirajBrojSaTackom(Math.round(fiksnaDostava)) + " RSD";
            dostavaInfoBox.style.display = "block";
            btnObrisiListu.style.display = "block";

            let trenutnaSumaStavki = 0;
            stanje.clanoviUcesnici.forEach(o => {
                trenutnaSumaStavki += (stanje.rucniIznosi[o] || 0);
            });

            // Poređenje isključivo sa iznosom samog računa (bez dostave, jer se ona deli automatski)
            const ostatak = stanje.vRacun - trenutnaSumaStavki;

            if (Math.abs(ostatak) < 0.01 && sumaUkupno > 0) {
                statusRazlikeContainer.innerHTML = `<div class="info-box">Izbori su potpuno izbalansirani! (Dostava se dodaje automatski na QR)</div>`;
                validnaPodelaFlag = true;
            } else if (ostatak > 0) {
                statusRazlikeContainer.innerHTML = `<div class="warning-box">Preostalo od računa: <strong>${formatirajBrojSaTackom(ostatak)} RSD</strong></div>`;
                validnaPodelaFlag = false;
            } else {
                statusRazlikeContainer.innerHTML = `<div class="error-box">Višak preko računa: <strong>${formatirajBrojSaTackom(Math.abs(ostatak))} RSD</strong></div>`;
                validnaPodelaFlag = false;
            }
        } else {
            dostavaInfoBox.style.display = "none";
            btnObrisiListu.style.display = "none";
            statusRazlikeContainer.innerHTML = "";
            validnaPodelaFlag = false;
        }
    }

    if (validnaPodelaFlag && sumaUkupno > 0 && stanje.userName.trim() && stanje.userBank.trim()) {
        btnGenerisiQR.style.display = "block";
    } else {
        btnGenerisiQR.style.display = "none";
        qrRezultatiContainer.innerHTML = "";
    }
}

function renderujRucneUcesnike() {
    listaUcesnikaContainer.innerHTML = "";
    stanje.clanoviUcesnici.forEach(o => {
        const row = document.createElement("div");
        row.className = "participant-row";
        
        const nameDiv = document.createElement("div");
        nameDiv.className = "participant-name";
        nameDiv.textContent = o + ":";
        
        const inputNum = document.createElement("input");
        inputNum.type = "text";
        inputNum.inputMode = "numeric";
        inputNum.className = "participant-input";
        inputNum.placeholder = "0";
        inputNum.value = stanje.rucniIznosi[o] ? stanje.rucniIznosi[o] : "";
        inputNum.addEventListener("input", (e) => {
            stanje.rucniIznosi[o] = parseFloat(e.target.value) || 0;
            osveziProracune();
        });
        
        const deleteBtn = document.createElement("button");
        deleteBtn.className = "participant-delete";
        deleteBtn.textContent = "❌";
        deleteBtn.title = "Ukloni " + o;
        deleteBtn.addEventListener("click", () => {
            stanje.clanoviUcesnici = stanje.clanoviUcesnici.filter(item => item !== o);
            delete stanje.rucniIznosi[o];
            renderujRucneUcesnike();
            osveziProracune();
        });
        
        row.appendChild(nameDiv);
        row.appendChild(inputNum);
        row.appendChild(deleteBtn);
        listaUcesnikaContainer.appendChild(row);
    });
}

function proveriGlavniQRUslov() {
    osveziProracune();
}

function generisiQRKodove() {
    qrRezultatiContainer.innerHTML = "";
    const sumaUkupno = stanje.vRacun + stanje.vDostava;
    const cRacun = ocistiRacun(stanje.userBank);
    const racunZaPrikaz = formatirajZaPrikaz(cRacun);
    const imePrimaoca = ukloniKvacice(stanje.userName.trim());

    if (!imePrimaoca || !cRacun) {
        alert("⚠️ Popuni podatke o primaocu na vrhu strane!");
        return;
    }

    if (stanje.metoda === "Ravnopravno") {
        const poOsobi = Math.round(sumaUkupno / stanje.brojLjudi);
        const izFmt = (poOsobi).toFixed(2).replace('.', ',');
        const ipsData = `K:PR|V:01|C:1|R:${cRacun}|N:${imePrimaoca}|I:RSD${izFmt}|SF:289|S:podela`;
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(ipsData)}`;
        const nazivFajla = `ips-qr-zajednicki-${poOsobi}rsd.png`;
        const tekstPoruke = `Tvoj deo iznosi ${formatirajBrojSaTackom(poOsobi)} RSD.\nPrimalac: ${stanje.userName.trim()}\nRačun: ${racunZaPrikaz}`;

        const card = document.createElement("div");
        card.className = "qr-card";

        const h4 = document.createElement("h4");
        h4.textContent = `Iznos: ${formatirajBrojSaTackom(poOsobi)} RSD`;
        card.appendChild(h4);

        const qrWrapper = document.createElement("div");
        qrWrapper.className = "qr-image-wrapper";
        const qrBox = document.createElement("div");
        qrBox.className = "qr-image-box";
        const img = document.createElement("img");
        img.src = qrUrl;
        img.alt = "IPS QR Kod";
        qrBox.appendChild(img);
        qrWrapper.appendChild(qrBox);
        card.appendChild(qrWrapper);

        const downloadBtn = document.createElement("button");
        downloadBtn.className = "qr-download-btn";
        downloadBtn.innerHTML = "💾 Sačuvaj QR";
        downloadBtn.addEventListener("click", () => {
            preuzmiQR(qrUrl, nazivFajla);
        });
        card.appendChild(downloadBtn);

        const shareBtn = document.createElement("button");
        shareBtn.className = "qr-download-btn";
        shareBtn.style.marginLeft = "8px";
        shareBtn.innerHTML = "📤 Podeli QR";
        shareBtn.addEventListener("click", () => {
            podeliQR(qrUrl, nazivFajla, tekstPoruke);
        });
        card.appendChild(shareBtn);

        qrRezultatiContainer.appendChild(card);
    } else {
        const brUcesnika = stanje.clanoviUcesnici.length;
        const fiksnaDostava = brUcesnika > 0 ? (stanje.vDostava / brUcesnika) : 0;

        for (const [ime, dug] of Object.entries(stanje.rucniIznosi)) {
            const ukupanDug = Math.round(dug + fiksnaDostava);

            if (ukupanDug > 0) {
                const izFmt = (ukupanDug).toFixed(2).replace('.', ',');
                const cistIme = ukloniKvacice(ime);
                const ipsData = `K:PR|V:01|C:1|R:${cRacun}|N:${imePrimaoca}|I:RSD${izFmt}|SF:289|S:podela-${cistIme}`;
                const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(ipsData)}`;
                const nazivFajla = `ips-qr-${cistIme.toLowerCase()}-${ukupanDug}rsd.png`;
                const detaljDostave = fiksnaDostava > 0
                    ? ` (${formatirajBrojSaTackom(dug)} + ${formatirajBrojSaTackom(Math.round(fiksnaDostava))} RSD dostava)`
                    : "";
                const tekstPoruke = `Ćao ${ime}, tvoj deo iznosi ${formatirajBrojSaTackom(ukupanDug)} RSD${detaljDostave}.\nPrimalac: ${stanje.userName.trim()}\nRačun: ${racunZaPrikaz}`;

                const card = document.createElement("div");
                card.className = "qr-card";

                const h4 = document.createElement("h4");
                h4.textContent = `${ime} - ${formatirajBrojSaTackom(ukupanDug)} RSD`;
                card.appendChild(h4);

                const qrWrapper = document.createElement("div");
                qrWrapper.className = "qr-image-wrapper";
                const qrBox = document.createElement("div");
                qrBox.className = "qr-image-box";
                const img = document.createElement("img");
                img.src = qrUrl;
                img.alt = "IPS QR Kod";
                qrBox.appendChild(img);
                qrWrapper.appendChild(qrBox);
                card.appendChild(qrWrapper);

                const downloadBtn = document.createElement("button");
                downloadBtn.className = "qr-download-btn";
                downloadBtn.innerHTML = "💾 Sačuvaj QR";
                downloadBtn.addEventListener("click", () => {
                    preuzmiQR(qrUrl, nazivFajla);
                });
                card.appendChild(downloadBtn);

                const shareBtn = document.createElement("button");
                shareBtn.className = "qr-download-btn";
                shareBtn.style.marginLeft = "8px";
                shareBtn.innerHTML = "📤 Podeli QR";
                shareBtn.addEventListener("click", () => {
                    podeliQR(qrUrl, nazivFajla, tekstPoruke);
                });
                card.appendChild(shareBtn);

                qrRezultatiContainer.appendChild(card);
            }
        }
    }
}
ucitajPrimaoca();
