import express from "express";
import fetch from "node-fetch";

const app = express();
app.use(express.json());
app.use(express.static("public"));

console.log("🟢 Unapređeni Minichat Wiki-Helper server pokrenut...");

// Helper: filteriše i čisti tekst
function cleanText(text) {
    // Uklanja reference [1], [2], višestruke prazne linije
    text = text.replace(/\[[0-9]+\]/g, "");
    text = text.replace(/\n{2,}/g, "\n\n");
    return text.trim();
}

// Helper: skraćuje tekst na maxWords reči
function shortenText(text, maxWords = 500) {
    const words = text.split(/\s+/);
    if (words.length <= maxWords) return text;
    return words.slice(0, maxWords).join(" ") + "…";
}

// Funkcija koja traži više Wiki naslova i spaja rezultate
async function searchMultipleWikipedia(titles = []) {
    let combinedText = "";

    for (let title of titles) {
        const searchUrl = `https://sr.wikipedia.org/w/api.php?action=query&list=search&format=json&srsearch=${encodeURIComponent(title)}`;
        const searchRes = await fetch(searchUrl);
        const searchData = await searchRes.json();

        if (!searchData.query.search.length) continue;

        const firstTitle = searchData.query.search[0].title;

        const extractUrl = `https://sr.wikipedia.org/w/api.php?action=query&prop=extracts&format=json&titles=${encodeURIComponent(firstTitle)}&explaintext=1&redirects=1`;
        const extractRes = await fetch(extractUrl);
        const extractData = await extractRes.json();

        const pages = extractData.query.pages;
        const pageId = Object.keys(pages)[0];
        if (pageId === "-1") continue;

        let text = pages[pageId].extract;
        if (!text) continue;

        text = cleanText(text);
        combinedText += text + "\n\n";
    }

    if (!combinedText) return "Nije pronađen relevantan članak na srpskoj Wikipediji.";

    return shortenText(combinedText, 500); // skraćuje na 500 reči
}

// Ruta za chat
app.post("/ask", async (req, res) => {
    const question = req.body.question || "";
    console.log("Pitanje:", question);

    try {
        // Definišemo više naslova za pretragu
        const titles = [
            question,
            `${question} (Muzej)`,
            `${question} (istorija)`
        ];

        const answer = await searchMultipleWikipedia(titles);
        console.log("Odgovor (prvih 200 karaktera):", answer.substring(0, 200) + (answer.length > 200 ? "..." : ""));
        res.json({ answer });
    } catch (e) {
        console.error(e);
        res.json({ answer: "Greška pri pretrazi Wikipedije." });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🟢 Minichat Wiki-Helper radi na portu ${PORT}`);
});