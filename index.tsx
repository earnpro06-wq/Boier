import { GoogleGenAI, Type } from "@google/genai";

// Initialize the Gemini API with the system-provided API Key
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// DOM Elements
const imageInput = document.getElementById('imageInput') as HTMLInputElement;
const previewContainer = document.getElementById('preview-container');
const imagePreview = document.getElementById('imagePreview') as HTMLImageElement;
const uploadPlaceholder = document.getElementById('upload-placeholder');
const generateBtn = document.getElementById('generateBtn');
const setupView = document.getElementById('setup-view');
const loadingView = document.getElementById('loading-view');
const resultView = document.getElementById('result-view');
const questionText = document.getElementById('question-text');
const answerText = document.getElementById('answer-text');
const progressIndicator = document.getElementById('progress-indicator');
const nextBtn = document.getElementById('nextBtn');
const backBtn = document.getElementById('backBtn');
const ttsBtn = document.getElementById('ttsBtn');
const qCountInput = document.getElementById('qCount') as HTMLInputElement;
const langSelect = document.getElementById('langSelect') as HTMLSelectElement;

let qaList: { question: string, answer: string }[] = [];
let currentIndex = 0;
let currentLanguage = "Bengali";

// Image Preview Logic
imageInput.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            imagePreview.src = event.target?.result as string;
            previewContainer?.classList.remove('hidden');
            uploadPlaceholder?.classList.add('hidden');
        };
        reader.readAsDataURL(file);
    }
});

// Helper: Convert file to base64 for the API
const fileToGenerativePart = async (file: File) => {
    const base64EncodedDataPromise = new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1]);
        };
        reader.readAsDataURL(file);
    });
    return {
        inlineData: {
            data: await base64EncodedDataPromise as string,
            mimeType: file.type,
        },
    };
};

// Generate Content
generateBtn?.addEventListener('click', async () => {
    const file = imageInput.files?.[0];
    if (!file) {
        alert('সাজ্জাদ, আগে একটি ছবি সিলেক্ট করো!');
        return;
    }

    const count = parseInt(qCountInput.value) || 5;
    currentLanguage = langSelect.value;

    // Transition to Loading State
    setupView?.classList.add('hidden');
    loadingView?.classList.remove('hidden');

    try {
        const imagePart = await fileToGenerativePart(file);
        const prompt = `Analyze this image of a book page and generate exactly ${count} study questions and their corresponding answers.
        The questions and answers must be in ${currentLanguage}.
        Return only a JSON array of objects. Each object should have 'question' and 'answer' keys.
        Example: [{"question": "...", "answer": "..."}, ...]`;

        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: [{ parts: [imagePart, { text: prompt }] }],
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            question: { type: Type.STRING },
                            answer: { type: Type.STRING }
                        },
                        required: ["question", "answer"]
                    }
                }
            }
        });

        const jsonStr = response.text;
        qaList = JSON.parse(jsonStr || "[]");

        if (qaList.length > 0) {
            currentIndex = 0;
            displayCurrentQA();
            loadingView?.classList.add('hidden');
            resultView?.classList.remove('hidden');
        } else {
            throw new Error("No questions generated.");
        }

    } catch (error) {
        console.error(error);
        alert('দুঃখিত সাজ্জাদ, কিছু একটা ভুল হয়েছে। আবার চেষ্টা করো!');
        loadingView?.classList.add('hidden');
        setupView?.classList.remove('hidden');
    }
});

function displayCurrentQA() {
    if (!qaList[currentIndex]) return;
    
    const item = qaList[currentIndex];
    if (questionText) questionText.textContent = item.question;
    if (answerText) answerText.textContent = item.answer;
    if (progressIndicator) progressIndicator.textContent = `প্রশ্ন ${currentIndex + 1} / ${qaList.length}`;
    
    // Update next button text for last item
    if (nextBtn) {
        if (currentIndex === qaList.length - 1) {
            nextBtn.innerHTML = `<span>আবার শুরু করো</span> <i class="fas fa-redo"></i>`;
        } else {
            nextBtn.innerHTML = `<span>পরবর্তী প্রশ্ন</span> <i class="fas fa-arrow-right"></i>`;
        }
    }
}

nextBtn?.addEventListener('click', () => {
    if (currentIndex < qaList.length - 1) {
        currentIndex++;
        displayCurrentQA();
    } else {
        // Reset back to main setup view
        resultView?.classList.add('hidden');
        setupView?.classList.remove('hidden');
        imageInput.value = "";
        previewContainer?.classList.add('hidden');
        uploadPlaceholder?.classList.remove('hidden');
    }
});

backBtn?.addEventListener('click', () => {
    resultView?.classList.add('hidden');
    setupView?.classList.remove('hidden');
});

// Text to Speech logic for Bengali and English
ttsBtn?.addEventListener('click', () => {
    if (!qaList[currentIndex]) return;
    
    const textToSpeak = `${qaList[currentIndex].question}. উত্তর হলো: ${qaList[currentIndex].answer}`;
    
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    
    if (currentLanguage === "Bengali") {
        utterance.lang = 'bn-BD';
    } else {
        utterance.lang = 'en-US';
    }

    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
});