const canvas = document.getElementById('visualizerCanvas');
const ctx = canvas.getContext('2d');
const pads = document.querySelectorAll('.pad');

// --- Visualizer Config ---
const colorMap = {
    'red': '231, 76, 60',
    'blue': '52, 152, 219',
    'green': '46, 204, 113',
    'yellow': '241, 196, 15',
    'purple': '155, 89, 186',
    'orange': '230, 126, 34',
    'pink': '255, 102, 178',
    'cyan': '26, 188, 156',
    'lime': '164, 222, 2',
    'gray': '149, 165, 166'
};

let ripples = [];
let particles = [];
let tempBackgroundColor = null;

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// --- Visualizer Classes ---
class Ripple {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.radius = 0;
        this.maxRadius = 150;
        this.opacity = 1;
        this.speed = 4;
    }

    update() {
        this.radius += this.speed;
        this.opacity = 1 - (this.radius / this.maxRadius);
        return this.radius > this.maxRadius || this.opacity < 0.01;
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2, false);
        ctx.strokeStyle = `rgba(${this.color}, ${this.opacity})`;
        ctx.lineWidth = 5;
        ctx.stroke();
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.radius = Math.random() * 3 + 1;
        this.velocity = {
            x: (Math.random() - 0.5) * (Math.random() * 6),
            y: (Math.random() - 0.5) * (Math.random() * 6)
        };
        this.alpha = 1;
        this.friction = 0.99;
    }

    update() {
        this.velocity.x *= this.friction;
        this.velocity.y *= this.friction;
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.alpha -= 0.02;
        return this.alpha <= 0;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2, false);
        ctx.fillStyle = `rgba(${this.color}, 1)`;
        ctx.fill();
        ctx.restore();
    }
}

function animate() {
    if (tempBackgroundColor && tempBackgroundColor.alpha > 0) {
        ctx.fillStyle = `rgba(${tempBackgroundColor.color}, ${tempBackgroundColor.alpha})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        tempBackgroundColor.alpha -= 0.05;
    } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    ripples = ripples.filter(ripple => {
        ripple.draw();
        return !ripple.update();
    });

    particles = particles.filter(particle => {
        particle.draw();
        return !particle.update();
    });

    requestAnimationFrame(animate);
}
animate();


// --- Audio Logic ---
const sounds = {};
const activeAudios = []; // Keep track of all playing audios to stop them later
const volumeInput = document.getElementById('volume');
const loopInput = document.getElementById('loop');
const stopAllBtn = document.getElementById('stopAll');

// Preload audio objects
pads.forEach(pad => {
    const soundName = pad.dataset.sound;
    if (soundName) {
        sounds[soundName] = new Audio(`sounds/${soundName}.mp3`);

        // Add event listener for when audio ends to remove visual active state
        sounds[soundName].addEventListener('ended', () => {
            if (!sounds[soundName].loop) {
                pad.classList.remove('active-sound');
                const video = pad.querySelector('video');
                if (video) {
                    video.pause();
                    video.currentTime = 0;
                }
            }
        });
    }
});

function playSoundEffects(pad) {
    pad.classList.add('active');
    setTimeout(() => pad.classList.remove('active'), 200);

    const padClass = Array.from(pad.classList).find(c => colorMap[c]);
    const rgbColor = colorMap[padClass] || '255, 255, 255';

    const rect = pad.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    ripples.push(new Ripple(centerX, centerY, rgbColor));
    tempBackgroundColor = { color: rgbColor, alpha: 0.3 };

    for (let i = 0; i < 20; i++) {
        particles.push(new Particle(centerX, centerY, rgbColor));
    }
}

function playSound(name) {
    const audio = sounds[name];
    const pad = document.querySelector(`.pad[data-sound="${name}"]`);
    const video = pad ? pad.querySelector('video') : null;

    if (audio) {
        // Stop current instance if playing (re-trigger behavior)
        if (!audio.paused) {
            audio.pause();
            audio.currentTime = 0;
        }

        // Properties
        audio.currentTime = 0;
        const volumeVal = parseFloat(volumeInput.value);
        audio.volume = volumeVal * volumeVal; // Logarithmic perception
        audio.loop = loopInput.checked;

        // Play Audio
        audio.play().catch(e => console.error(`Error playing ${name}:`, e));

        // Play Video if available
        if (video) {
            video.currentTime = 0;
            video.volume = volumeVal * volumeVal; // Sync volume
            video.play().catch(e => console.log('Video play failed (likely missing file):', e));
            // Sync loop state
            video.loop = loopInput.checked;
        }

        // Visual State
        if (pad) {
            pad.classList.add('active-sound');
        }

        if (!activeAudios.includes(audio)) {
            activeAudios.push(audio);
        }
    }
}

function triggerPad(pad) {
    if (!pad) return;
    const soundName = pad.dataset.sound;
    if (soundName) {
        playSound(soundName);
        playSoundEffects(pad);
    }
}

// Click Listeners
pads.forEach(pad => {
    pad.addEventListener('click', () => triggerPad(pad));
});

// Keyboard Listeners
window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    const pad = document.querySelector(`.pad[data-key="${key}"]`);
    if (pad) {
        triggerPad(pad);
    }
});

// Controls
// Controls
volumeInput.addEventListener('input', (e) => {
    const rawVal = parseFloat(e.target.value);
    const vol = rawVal * rawVal; // Logarithmic perception (square)

    // Update ALL preloaded audio objects (active or not)
    Object.values(sounds).forEach(audio => {
        audio.volume = vol;
    });

    // Update ALL video elements
    pads.forEach(pad => {
        const video = pad.querySelector('video');
        if (video) {
            video.volume = vol;
        }
    });
});

loopInput.addEventListener('change', (e) => {
    const loop = e.target.checked;
    activeAudios.forEach(audio => {
        audio.loop = loop;
        // Also update video loops for active sounds
        const name = Object.keys(sounds).find(key => sounds[key] === audio);
        if (name) {
            const pad = document.querySelector(`.pad[data-sound="${name}"]`);
            const video = pad ? pad.querySelector('video') : null;
            if (video) video.loop = loop;
        }
    });
});

stopAllBtn.addEventListener('click', () => {
    activeAudios.forEach(audio => {
        audio.pause();
        audio.currentTime = 0;
    });

    // Stop all videos and reset UI
    pads.forEach(pad => {
        pad.classList.remove('active-sound');
        const video = pad.querySelector('video');
        if (video) {
            video.pause();
            video.currentTime = 0;
        }
    });

    activeAudios.length = 0;
});
