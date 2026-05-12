const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let settingsWindow;
let tray;
let isQuitting = false;
let physicsEnabled = true;
let petConfig = loadPetConfig();

function loadPetConfig() {
    const configPath = path.join(app.getPath('userData'), 'pet-config.json');
    try {
        if (fs.existsSync(configPath)) {
            return JSON.parse(fs.readFileSync(configPath, 'utf8'));
        }
    } 
    catch (e) {
        console.error('Failed to load config:', e);
    }
    return {
        name: 'Minizai',
        species: 'Dazai',
        personality: 'playful',
        savedPosition: null,
        stats: {
            level: 1,
            experience: 0,
            totalPlayTime: 0
        },
        petSettings: {
            name: 'Minizai',
            species: 'Dazai',
            image: 'assets/dazai/idle.png',
            size: 180,
            color: '#ffffff',
            physicsEnabled: true,
            bounce: 0.8,
            gravity: 0.5,
            autoInteract: 30,
            animSpeed: 'normal',
            autoStart: false,
            collision: { width: 0.6, height: 0.8, offsetX: 0, offsetY: 0.1 },
            stats: { hunger: 100, happiness: 100, energy: 100 }
        }
    };
}

function savePetConfig() {
    const configPath = path.join(app.getPath('userData'), 'pet-config.json');
    try {
        fs.writeFileSync(configPath, JSON.stringify(petConfig, null, 2));
    } catch (e) {
        console.error('Failed to save config:', e);
    }
}

function createWindow() {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;
    const savedPos = petConfig.savedPosition || { x: width - 250, y: height - 280 };
    
    mainWindow = new BrowserWindow({
        width: 250,
        height: 280,
        x: savedPos.x,
        y: savedPos.y,
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            enableRemoteModule: true
        },
        icon: path.join(__dirname, 'assets', 'icon.png')
    });
    
    mainWindow.loadFile('index.html');
    mainWindow.setIgnoreMouseEvents(false);
    mainWindow.setVisibleOnAllWorkspaces(true);
    
    createTray();
    
    mainWindow.on('moved', () => {
        const [x, y] = mainWindow.getPosition();
        petConfig.savedPosition = { x, y };
    });
    
    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow.hide();
        } 
    });
    
    globalShortcut.register('CommandOrControl+Shift+P', () => {
        mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    });
    
    globalShortcut.register('CommandOrControl+Shift+D', () => {
        openSettings();
    });

    globalShortcut.register('CommandOrControl+Shift+K', () => {
        if (mainWindow) mainWindow.webContents.send('toggle-ui', 'stats');
    });

    globalShortcut.register('CommandOrControl+Shift+L', () => {
        if (mainWindow) mainWindow.webContents.send('toggle-ui', 'controls');
    });

    globalShortcut.register('CommandOrControl+Shift+Q', () => {
        isQuitting = true;
        savePetConfig();
        app.quit();
    });
}

function createTray() {
    const iconPath = path.join(__dirname, 'assets', 'icon.png');
    const icon = fs.existsSync(iconPath) 
        ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
        : null;
        
    if (tray) tray.destroy();
    tray = new Tray(icon || nativeImage.createEmpty());
    
    const contextMenu = Menu.buildFromTemplate([
        {
            label: `Show ${petConfig.name}`,
            click: () => mainWindow.show()
        },
        {
            label: 'Feed',
            click: () => mainWindow.webContents.send('pet-command', 'feed')
        },
        {
            label: 'Play',
            click: () => mainWindow.webContents.send('pet-command', 'play')
        },
        {
            label: 'Settings',
            click: () => openSettings()
        },
        { type: 'separator' },
        {
            label: 'Physics: ' + (physicsEnabled ? 'ON' : 'OFF'),
            click: () => {
                physicsEnabled = !physicsEnabled;
                mainWindow.webContents.send('toggle-physics', physicsEnabled);
                createTray();
            }
        },
        { type: 'separator' },
        {
            label: 'Quit',
            click: () => {
                isQuitting = true;
                savePetConfig();
                app.quit();
            }
        }
    ]);
    
    tray.setToolTip(`${petConfig.name} the ${petConfig.species}`);
    tray.setContextMenu(contextMenu);
    
    tray.on('click', () => {
        mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    });
}

function openSettings() {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
        settingsWindow.focus();
        return;
    }
    
    settingsWindow = new BrowserWindow({
        width: 700,
        height: 500,
        title: 'Minizai Control Center',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        },
        autoHideMenuBar: true,
        icon: path.join(__dirname, 'assets', 'icon.png')
    });
    
    settingsWindow.loadFile('editor.html');
    settingsWindow.on('closed', () => { settingsWindow = null; });
}

app.whenReady().then(() => {
    createWindow();
    
    // Set auto-start based on config
    const startAtLogin = petConfig.petSettings ? petConfig.petSettings.autoStart : false;
    app.setLoginItemSettings({
        openAtLogin: startAtLogin,
        path: app.getPath('exe')
    });

    setInterval(savePetConfig, 60000);
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
    globalShortcut.unregisterAll();
});

// --- IMPROVED POSITIONING IPC ---
ipcMain.on('update-position', (event, data) => {
    const { x, y, windowWidth, windowHeight } = data;
    
    if (mainWindow) {
        // Update size if it changed
        const [currW, currH] = mainWindow.getSize();
        if (windowWidth && windowHeight && (currW !== Math.round(windowWidth) || currH !== Math.round(windowHeight))) {
            mainWindow.setSize(Math.round(windowWidth), Math.round(windowHeight));
        }
        
        // Trust the renderer's calculated position (which includes physics and screen bounds)
        mainWindow.setPosition(Math.round(x), Math.round(y));
    }
});

ipcMain.on('pet-experience', (event, amount) => {
    petConfig.stats.experience += amount;
    if (petConfig.stats.experience >= 100) {
        petConfig.stats.level++;
        petConfig.stats.experience = 0;
        mainWindow.webContents.send('level-up', petConfig.stats.level);
    }
});

ipcMain.on('update-playtime', (event, seconds) => {
    petConfig.stats.totalPlayTime += seconds;
});

ipcMain.on('request-pet-settings', (event) => {
    const settings = { 
        ...(petConfig.petSettings || petConfig),
        savedPosition: petConfig.savedPosition 
    };
    event.sender.send('send-pet-settings', settings);
});

ipcMain.on('apply-pet-settings', (event, settings) => {
    petConfig.petSettings = { ...petConfig.petSettings, ...settings };
    petConfig.name = settings.name || petConfig.name;
    petConfig.species = settings.species || petConfig.species;
    
    // Update auto-start setting
    app.setLoginItemSettings({
        openAtLogin: !!settings.autoStart,
        path: app.getPath('exe')
    });

    if (tray) tray.setToolTip(`${petConfig.name} the ${petConfig.species}`);
    
    if (mainWindow && mainWindow.webContents) {
        mainWindow.webContents.send('update-pet-settings', settings);
    }
    
    savePetConfig();
});

ipcMain.on('save-pet-settings', (event, settings) => {
    petConfig.petSettings = { ...petConfig.petSettings, ...settings };
    petConfig.name = settings.name || petConfig.name;
    petConfig.species = settings.species || petConfig.species;
    
    // Update auto-start setting
    app.setLoginItemSettings({
        openAtLogin: !!settings.autoStart,
        path: app.getPath('exe')
    });

    savePetConfig();
});

ipcMain.on('open-settings', () => {
    openSettings();
});

ipcMain.on('quit-app', () => {
    isQuitting = true;
    savePetConfig();
    app.quit();
});

ipcMain.on('pet-interaction', (event) => {
    // Reward interaction with a small amount of XP
    petConfig.stats.experience += 5;
    if (petConfig.stats.experience >= 100) {
        petConfig.stats.level++;
        petConfig.stats.experience = 0;
        if (mainWindow) mainWindow.webContents.send('level-up', petConfig.stats.level);
    }
});