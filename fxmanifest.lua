fx_version 'cerulean'
game 'gta5'

author 'Core'
description 'Cinematic Loading Screen'
version '3.0.0'

loadscreen 'ui_page/build/index.html'
loadscreen_manual_shutdown 'yes'
loadscreen_cursor 'yes'

files {
    'ui_page/build/index.html',
    'ui_page/build/locale.js',
    'ui_page/build/overrides.js',
    'ui_page/build/static/**'
}

client_scripts {
    'config.js',
    'client.js',
}

dependencies {
    'bridge'
}
