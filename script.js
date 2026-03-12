import { GoogleGenerativeAI } from '@google/generative-ai';

// State to store our uploaded image files
const images = {
    face: null,
    environment: null,
    vibe: null
};

// DOM Elements
const dropZones = {
    face: document.getElementById('drop-zone-face'),
    environment: document.getElementById('drop-zone-environment'),
    vibe: document.getElementById('drop-zone-vibe')
};

const inputs = {
    face: document.getElementById('input-face'),
    environment: document.getElementById('input-environment'),
    vibe: document.getElementById('input-vibe')
};

const generateBtn = document.getElementById('generateBtn');
const btnText = generateBtn.querySelector('.btn-text');
const btnIcon = generateBtn.querySelector('.fa-wand-magic-sparkles');
const loader = generateBtn.querySelector('.loader');

const resultCard = document.getElementById('resultCard');
const promptOutput = document.getElementById('promptOutput');
const copyBtn = document.getElementById('copyBtn');
const apiKeyInput = document.getElementById('geminiApiKey');

// Initialize App
function init() {
    setupDragAndDrop();
    setupFileInputs();
    generateBtn.addEventListener('click', handleGenerate);
    copyBtn.addEventListener('click', copyToClipboard);
}

// Global scope for HTML onclick
window.removeImage = function(type) {
    images[type] = null;
    inputs[type].value = ''; // Clear file input
    
    const previewContainer = document.getElementById(`preview-${type}`);
    const img = previewContainer.querySelector('img');
    img.src = '';
    previewContainer.style.display = 'none';
    
    updateGenerateButton();
};

function setupDragAndDrop() {
    ['face', 'environment', 'vibe'].forEach(type => {
        const zone = dropZones[type];
        
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            zone.querySelector('.upload-area').classList.add('dragover');
        });

        zone.addEventListener('dragleave', () => {
            zone.querySelector('.upload-area').classList.remove('dragover');
        });

        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.querySelector('.upload-area').classList.remove('dragover');
            
            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                handleFile(e.dataTransfer.files[0], type);
            }
        });
    });
}

function setupFileInputs() {
    ['face', 'environment', 'vibe'].forEach(type => {
        inputs[type].addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
                handleFile(e.target.files[0], type);
            }
        });
    });
}

function handleFile(file, type) {
    if (!file.type.startsWith('image/')) {
        alert('Please upload an image file.');
        return;
    }

    images[type] = file;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        const previewContainer = document.getElementById(`preview-${type}`);
        const img = previewContainer.querySelector('img');
        img.src = e.target.result;
        previewContainer.style.display = 'block';
    };
    reader.readAsDataURL(file);

    updateGenerateButton();
}

function updateGenerateButton() {
    // Enable only if ALL 3 images are uploaded
    if (images.face && images.environment && images.vibe) {
        generateBtn.disabled = false;
    } else {
        generateBtn.disabled = true;
    }
}

// Main Generate Function
async function handleGenerate() {
    const apiKey = apiKeyInput.value.trim();
    
    setLoadingState(true);
    resultCard.style.display = 'none';
    promptOutput.textContent = '';
    promptOutput.classList.add('typing-effect');
    promptOutput.classList.remove('done');

    try {
        let generatedPrompt = '';
        
        if (apiKey) {
            generatedPrompt = await generateWithGeminiAPI(apiKey);
        } else {
            generatedPrompt = await generateMockPrompt();
        }

        resultCard.style.display = 'block';
        typePrompt(generatedPrompt);
        
    } catch (error) {
        alert("Error generating prompt: " + error.message);
        console.error(error);
    } finally {
        setLoadingState(false);
    }
}

function setLoadingState(isLoading) {
    if (isLoading) {
        generateBtn.disabled = true;
        btnText.style.display = 'none';
        btnIcon.style.display = 'none';
        loader.style.display = 'block';
    } else {
        generateBtn.disabled = false;
        btnText.style.display = 'inline';
        btnIcon.style.display = 'inline';
        loader.style.display = 'none';
    }
}

// Convert File to Generative Part objects
async function fileToGenerativePart(file) {
    const base64EncodedDataPromise = new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(file);
    });
    return {
      inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
    };
}

async function generateWithGeminiAPI(apiKey) {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-002" });

    const promptText = `
    You are an expert AI image prompt engineer. I am providing you with 3 images:
    1. The first image contains a face/subject.
    2. The second image sets the environment/background.
    3. The third image represents the overall vibe, lighting, color grading, and artistic style.
    
    Based on these 3 images, write a highly detailed, professional prompt (like for Midjourney or Stable Diffusion) to generate a new, single cohesive image that combines the features of the person in image 1, placed perfectly inside the environment of image 2, stylized completely with the artistic mood, colors, and lighting of image 3.
    Return ONLY the prompt string, nothing else. Make it descriptive and evocative.
    `;

    const imageParts = await Promise.all([
      fileToGenerativePart(images.face),
      fileToGenerativePart(images.environment),
      fileToGenerativePart(images.vibe)
    ]);

    const result = await model.generateContent([promptText, ...imageParts]);
    const response = await result.response;
    return response.text().trim();
}

async function generateMockPrompt() {
    return new Promise(resolve => {
        setTimeout(() => {
            const adjectives = ["Cinematic", "Ethereal", "Moody", "Vibrant", "Hyperrealistic", "Dreamlike"];
            const randomAdj = adjectives[Math.floor(Math.random() * adjectives.length)];
            
            const prompt = `A highly detailed portrait of the subject with their distinct facial features, seamlessly integrated into a breathtaking environment matching the uploaded scenery. The entire scene is bathed in a ${randomAdj.toLowerCase()} atmosphere, inheriting the exact color palette, lighting nuances, and artistic flair from the vibe reference image. Shot on 35mm lens, 8k resolution, photorealistic details, dramatic lighting, masterpiece.`;
            resolve(prompt);
        }, 2000); // Simulate API call delay
    });
}

// Typing effect for the result
function typePrompt(text) {
    promptOutput.textContent = '';
    let i = 0;
    
    function typeChar() {
        if (i < text.length) {
            promptOutput.textContent += text.charAt(i);
            i++;
            // Vary typing speed slightly for realism
            const speed = Math.random() * (30 - 10) + 10;
            setTimeout(typeChar, speed);
        } else {
            promptOutput.classList.add('done');
        }
    }
    
    typeChar();
}

async function copyToClipboard() {
    const text = promptOutput.textContent;
    if (!text) return;
    
    try {
        await navigator.clipboard.writeText(text);
        
        // Visual feedback
        const originalHtml = copyBtn.innerHTML;
        copyBtn.innerHTML = '<i class="fa-solid fa-check" style="color: #4CAF50;"></i>';
        setTimeout(() => {
            copyBtn.innerHTML = originalHtml;
        }, 2000);
    } catch (err) {
        console.error('Failed to copy!', err);
    }
}

// Start app
init();
