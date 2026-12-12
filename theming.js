/* global PIXI, Sakura, snowStorm */ // provided by the lazily loaded vendor scripts
/*
Hydrus Companion
Copyright (C) 2019  prkc

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

// Theme assets are lazy-loaded on demand so that users who do not use themes
// never pay for (or expose) the ~800 KB Live2D/Pixi runtime, snow or sakura code.
const HC_LIVE2D_SCRIPTS = [
  'live2dcubismcore.min.js', // Live2D Cubism core runtime
  'pixi.min.js',             // Pixi.js renderer
  'unsafe-eval.min.js',      // @pixi/unsafe-eval: keeps Pixi working under the MV3 CSP (no eval)
  'cubism4.min.js'           // pixi-live2d-display (Cubism 4), needs the three above
];
const hc_loaded_scripts = {};

// Load an extension-local script once; resolves when it has executed.
function loadScriptOnce(src) {
  if (!hc_loaded_scripts[src]) {
    hc_loaded_scripts[src] = new Promise(function(resolve, reject) {
      const el = document.createElement('script');
      el.src = src;
      el.async = false;
      el.onload = function() { resolve(); };
      el.onerror = function() {
        delete hc_loaded_scripts[src];
        reject(new Error('Failed to load ' + src));
      };
      (document.head || document.documentElement).appendChild(el);
    });
  }
  return hc_loaded_scripts[src];
}

// Load the Live2D stack strictly in order (each file depends on the previous ones).
async function ensureLive2dLibraries() {
  for (const src of HC_LIVE2D_SCRIPTS) {
    await loadScriptOnce(src);
  }
}

function isHit(model, id, posX, posY) {
  let ids = model.internalModel.coreModel._model.drawables.ids;
  let idx = 0;
  for(const i of ids) {
    if(i == id) {
      break;
    }
    ++idx;
  }

  const bounds = model.internalModel.getDrawableBounds(idx);

  let x = bounds.x*model.worldTransform.a + model.worldTransform.tx;
  let width = bounds.width*model.worldTransform.a;
  let y = bounds.y*model.worldTransform.d + model.worldTransform.ty;
  let height = bounds.height*model.worldTransform.d;

  return ((x <= posX) && (posX <= x + width) && (y <= posY) && (posY <= y + height));
}

function loadLive2d(path, width, height, scale, horizontalOffset, verticalOffset, autoInteract) {
  return ensureLive2dLibraries()
    .then(function() {
      return loadLive2dModel(path, width, height, scale, horizontalOffset, verticalOffset, autoInteract);
    })
    .catch(function(error) {
      console.log('Live2D theme failed to initialize:', error);
    });
}

async function loadLive2dModel(path, width, height, scale, horizontalOffset, verticalOffset, autoInteract)
{
  const response = await fetch(path);
  const jsonData = await response.json();
  jsonData['url'] = path;
  let idleMotions = [];
  let specialTouchMotions = [];
  let headTouchMotions = [];
  let otherTouchMotions = [];
  for(const motionGroupName of Object.keys(jsonData['FileReferences']['Motions'])) {
    for(const motionObj of jsonData['FileReferences']['Motions'][motionGroupName])
    {
      if((motionObj.hasOwnProperty("File") && motionObj["File"].toLowerCase().indexOf("idle") != -1) || motionGroupName.toLowerCase().indexOf("idle") != -1) {
        idleMotions.push(motionObj);
      }
      if(motionObj.hasOwnProperty("File") && motionObj["File"].toLowerCase().indexOf("special") != -1) {
        specialTouchMotions.push(motionObj);
      }
      if(motionObj.hasOwnProperty("File") && motionObj["File"].toLowerCase().indexOf("head") != -1) {
        headTouchMotions.push(motionObj);
      }
      if(motionObj.hasOwnProperty("File") && (motionObj["File"].toLowerCase().indexOf("main") != -1 || motionObj["File"].toLowerCase().indexOf("body") != -1)) {
        otherTouchMotions.push(motionObj);
      }
    }
  }
  jsonData['FileReferences']['Motions']['Idle'] = idleMotions;
  jsonData['FileReferences']['Motions']['SpecialTouch'] = specialTouchMotions;
  jsonData['FileReferences']['Motions']['HeadTouch'] = headTouchMotions;
  jsonData['FileReferences']['Motions']['OtherTouch'] = otherTouchMotions;
  const app = new PIXI.Application({
    view: document.getElementById("L2dCanvas"),
    width: width,
    height: height,
    autoStart: true,
    transparent: true
  });
  PIXI.live2d.config.idleMotionFadingDuration = 0;
  const modelSettings = new PIXI.live2d.Cubism4ModelSettings(jsonData);
  const model4 = await PIXI.live2d.Live2DModel.from(modelSettings, {autoInteract: autoInteract, motionPreload: "ALL"});
  app.view.style.width = width + "px";
  app.view.style.height = height + "px";
  app.view.style.display = "inline";
  app.renderer.resize(width, height);
  model4.scale.set(scale);
  model4.x = 0.5 * width + horizontalOffset;
  model4.y = 0.5 * height + verticalOffset;
  model4.anchor.set(0.5,0.5);
  app.renderer.view.addEventListener('click', function(event) {
    if (isHit(model4, 'TouchHead', event.offsetX, event.offsetY)) {
        model4.internalModel.motionManager.startRandomMotion("HeadTouch");
    } else if (isHit(model4, 'TouchSpecial', event.offsetX, event.offsetY)) {
        model4.internalModel.motionManager.startRandomMotion("SpecialTouch");
    } else {
        model4.internalModel.motionManager.startRandomMotion("OtherTouch");
    }
  });
  app.stage.addChild(model4);
  window.l2dmodel = model4;
}

//Apply theming
ready(function() {
hc_storage_get({
    ColorScheme: DEFAULT_COLOR_SCHEME,
    Snow: DEFAULT_SNOW,
    Sakura: DEFAULT_SAKURA,
    Live2DInteraction: DEFAULT_LIVE2D_INTERACTION,
    RandomTheme: DEFAULT_RANDOM_THEME,
    DisableThemeRandomization: DEFAULT_DISABLE_THEME_RANDOMIZATION
}, function(items) {
    var theme = items.ColorScheme;
    var rndThemes = items.RandomTheme.split(",");
    var rndThemesClean = [];
    var acceptedThemes = [
      'alice mana',
      'abercrombielive2d',
      'aurora',
      'ariake',
      'arkroyal-oath',
      'avrora',
      'blue-archive',
      'captain shinobu',
      'cheshirelive2d',
      'crow',
      'enterprise',
      'default',
      'facebook',
      'gacchi',
      'geocities',
      'groznylive2d',
      'holo',
      'illustrious',
      'januslive2d',
      'javelin',
      'l337 h4x0r',
      'laffey',
      'laffey2',
      'laffeylive2d',
      'gorizialive2d',
      'la_galissonnierelive2d',
      'lemalin',
      'lemalinlive2d',
      'lindomptable',
      'mouse',
      'night',
      'northcarolinalive2d',
      'poi',
      'pout',
      'sandy',
      'sanguinius',
      'senko',
      'shigure',
      'shimakazelive2d',
      'stars',
      'ungatari',
      'unicorn',
      'unicorn2',
      'unicorn3',
      'unicornlive2d',
      'victorious',
      'watame1',
      'watame2',
      'yuyushiki'
    ];
    for(var i = 0; i < rndThemes.length; i++) {
        if(acceptedThemes.indexOf(rndThemes[i].trim()) > -1) rndThemesClean.push(rndThemes[i].trim());
    }
    if(rndThemesClean.length > 0 && !items.DisableThemeRandomization) {
        theme = rndThemesClean[Math.floor(Math.random()*rndThemesClean.length)];
    }

    document.querySelectorAll('.popup #buttons + table tr td[class*="source-"]').forEach(elem => {
        elem.remove()
    });

    if(theme == 'night') {
        document.querySelectorAll("body, textarea, select, input").forEach( e =>
            {
                e.style.backgroundColor = "#343434";
                e.style.color = "#c9c5bd";
            }
        );
        document.querySelectorAll("a").forEach( e =>
                {
                    e.style.color = "#c9c5bd";
                }
        );
        document.querySelectorAll("#main").forEach( e =>
                {
                    e.style.backgroundColor = "#2b2b2b";
                    e.style.color = "#c9c5bd";
                }
        );
    } else if(theme == 'l337 h4x0r') {
        document.querySelectorAll("body, #main").forEach( e =>
            {
                e.style.backgroundColor = "black";
                e.style.color = "#39FF14";
                e.style.fontFamily = "monospace !important";
            }
        );
        document.querySelectorAll("a").forEach( e =>
                    {
                        e.style.color = "#39FF14 !important";
                        e.style.animation = "blinker 1s step-start infinite";
                    }
        );
        document.querySelectorAll("textarea, select, input, button").forEach( e =>
                    {
                        e.style.backgroundColor = "#191919";
                        e.style.color = "#39FF14";
                        e.style.fontFamily = "monospace !important";
                        e.style.animation = "blinker 1s step-start infinite";
                    }
        );
    } else if(theme == 'geocities') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/geocities/geocities.css' type='text/css' media='screen' />"));
    } else if(theme == 'senko') {
        let elem = document.querySelector('.popup #buttons + table tr');
        if(elem) elem.insertAdjacentHTML('beforeend',
        `<td class="source-senko" align="center">
          <a
            href="https://www.pixiv.net/member_illust.php?mode=medium&illust_id=74662033"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/senko/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'facebook') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/facebook/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'gacchi') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/gacchi/theme.css' type='text/css' media='screen' />"))
    }
    else if(theme == 'mouse') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/mouse/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'crow') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/crow/theme.css' type='text/css' media='screen' />"))

      var crow_noises = ['crowA.wav','crowB.wav','crowC.wav','crowD.wav','crowE.wav','crowF.wav','crowG.wav','crowH.wav']
      const popup = document.querySelector('.popup');
      if (popup) {
        document.querySelector('.popup').addEventListener('click', function (event) {
            if (event.target !== document.querySelector('#buttons') && event.target !== this) {
                return;
            }
            var noise = crow_noises[Math.floor(Math.random()*crow_noises.length)];
            (new Audio('themes/crow/'+noise)).play()
      })
      }

    } else if(theme == 'stars') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/stars/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'poi') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/poi/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'pout') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/pout/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'victorious') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/victorious/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'illustrious') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/illustrious/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'avrora') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/avrora/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'aurora') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/aurora/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'ariake') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/ariake/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'arkroyal-oath') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/arkroyal-oath/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'blue-archive') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/blue-archive/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'le malin') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/lemalin/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'laffey') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/laffey/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'laffey2') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/laffey2/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'lindomptable') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/lindomptable/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'shigure') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/shigure/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'ungatari') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/ungatari/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'unicorn') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/unicorn/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'unicorn2') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/unicorn2/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'unicorn3') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/unicorn3/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'sandy') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/sandy/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'sanguinius') {
      let elem = document.querySelector('.popup #buttons + table tr');
      if(elem) elem.insertAdjacentHTML('beforeend',
        `<td class="source-sanguinius" align="center">
          <a
            href="https://www.deviantart.com/v-strozzi/art/Sanguinius-673296008"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/sanguinius/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'holo') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/holo/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'javelin') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/javelin/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'enterprise') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/enterprise/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'laffeylive2d') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/laffeylive2d/theme.css' type='text/css' media='screen' />"))
        if(document.getElementById("L2dCanvas")) {
            //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
            try {
                loadLive2d('themes/laffeylive2d/lafei_4/lafei_4.model3.json', 600, 600, 0.1, 0, 45, items.Live2DInteraction);
            } catch(error) {
                console.log(error);
            }
        }
    } else if(theme == 'gorizialive2d') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/gorizialive2d/theme.css' type='text/css' media='screen' />"))
        if(document.getElementById("L2dCanvas")) {
            //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
            try {
                loadLive2d('themes/gorizialive2d/geliqiya_2/geliqiya_2.model3.json', 780, 600, 0.075, 175, -40, items.Live2DInteraction);
            } catch(error) {
                console.log(error);
            }
        }
    } else if(theme == 'cheshirelive2d') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/cheshirelive2d/theme.css' type='text/css' media='screen' />"))
        if(document.getElementById("L2dCanvas")) {
            //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
            try {
                loadLive2d('themes/cheshirelive2d/chaijun_4/chaijun_4.model3.json', 600, 600, 0.098, -35, -65, items.Live2DInteraction);
            } catch(error) {
                console.log(error);
            }
        }
    } else if(theme == 'la_galissonnierelive2d') {
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/la_galissonnierelive2d/theme.css' type='text/css' media='screen' />"))
        if(document.getElementById("L2dCanvas")) {
            //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
            try {
                loadLive2d('themes/la_galissonnierelive2d/jialisuoniye_3/jialisuoniye_3.model3.json', 600, 600, 0.104, -80, 45, items.Live2DInteraction);
            } catch(error) {
                console.log(error);
            }
        }
    } else if(theme == 'unicornlive2d') {
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/unicornlive2d/theme.css' type='text/css' media='screen' />"))
            if(document.getElementById("L2dCanvas")) {
                //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
                try {
                    loadLive2d('themes/unicornlive2d/dujiaoshou_6/dujiaoshou_6.model3.json', 780, 600, 0.115, -110, -50, items.Live2DInteraction);
                } catch(error) {
                    console.log(error);
                }
            }
    } else if(theme == 'abercrombielive2d') {
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/abercrombielive2d/theme.css' type='text/css' media='screen' />"))
            if(document.getElementById("L2dCanvas")) {
                //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
                try {
                    loadLive2d('themes/abercrombielive2d/abeikelongbi_3/abeikelongbi_3.model3.json', 780, 600, 0.0885, -110, -30, items.Live2DInteraction);
                } catch(error) {
                    console.log(error);
                }
            }
    } else if(theme == 'northcarolinalive2d') {
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/northcarolinalive2d/theme.css' type='text/css' media='screen' />"))
            if(document.getElementById("L2dCanvas")) {
                //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
                try {
                    loadLive2d('themes/northcarolinalive2d/beikaluolaina_2/beikaluolaina_2.model3.json', 780, 600, 0.13, -110, -10, items.Live2DInteraction);
                } catch(error) {
                    console.log(error);
                }
            }
    } else if(theme == 'lemalinlive2d') {
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/lemalinlive2d/theme.css' type='text/css' media='screen' />"))
            if(document.getElementById("L2dCanvas")) {
                //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
                try {
                    loadLive2d('themes/lemalinlive2d/edu_4/edu_4.model3.json', 780, 600, 0.13, -165, 30, items.Live2DInteraction);
                } catch(error) {
                    console.log(error);
                }
            }
    } else if(theme == 'januslive2d') {
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/januslive2d/theme.css' type='text/css' media='screen' />"))
            if(document.getElementById("L2dCanvas")) {
                //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
                try {
                    loadLive2d('themes/januslive2d/yanusi_3/yanusi_3.model3.json', 500, 600, 0.2, -10, -95, items.Live2DInteraction);
                } catch(error) {
                    console.log(error);
                }
            }
    } else if(theme == 'shimakazelive2d') {
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/shimakazelive2d/theme.css' type='text/css' media='screen' />"))
            if(document.getElementById("L2dCanvas")) {
                //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
                try {
                    loadLive2d('themes/shimakazelive2d/daofeng_4/daofeng_4.model3.json', 780, 600, 0.232, -225, 75, items.Live2DInteraction);
                } catch(error) {
                    console.log(error);
                }
            }
    } else if(theme == 'groznylive2d') {
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/groznylive2d/theme.css' type='text/css' media='screen' />"))
            if(document.getElementById("L2dCanvas")) {
                console.log("Initializing Live2D...");
                //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
                try {
                    loadLive2d('themes/groznylive2d/weiyan_6/weiyan_6.model3.json', 780, 600, 0.129, -250, 75, items.Live2DInteraction);
                } catch(error) {
                    console.log(error);
                }
            }
    } else if(theme == 'captain shinobu') {
        let elem = document.querySelector('.popup #buttons + table tr');
        if(elem) elem.insertAdjacentHTML('beforeend',
        `<td class="source-captain-shinobu" align="center">
          <a
            href="https://www.pixiv.net/member_illust.php?mode=medium&illust_id=39590259"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/captain-shinobu/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'watame1') {
        let elem = document.querySelector('.popup #buttons + table tr');
        if(elem) elem.insertAdjacentHTML('beforeend',
            `<td class="source-watame1" align="center"><a href="https://www.pixiv.net/member_illust.php?mode=medium&illust_id=87492449" target="_blank" rel="noopener">Image&nbsp;Source</a></td>`
        )
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/watame1/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'watame2') {
        let elem = document.querySelector('.popup #buttons + table tr');
        if(elem) elem.insertAdjacentHTML('beforeend',
            `<td class="source-watame2" align="center"><a href="https://www.pixiv.net/member_illust.php?mode=medium&illust_id=81646805" target="_blank" rel="noopener">Image Source</a></td>`
        )
        if(Math.random() < 0.25) {
            document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/watame2/bkg2.css' type='text/css' media='screen' />"))
        } else {
            document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/watame2/bkg1.css' type='text/css' media='screen' />"))
        }
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/watame2/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'yuyushiki') {
        let elem = document.querySelector('.popup #buttons + table tr');
        if(elem) elem.insertAdjacentHTML('beforeend',
        `<td class="source-yuyushiki" align="center">
          <a
            href="https://yuyushiki.net"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/yuyushiki/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'alice mana') {
        let elem = document.querySelector('.popup #buttons + table tr');
        if(elem) elem.insertAdjacentHTML('beforeend',
        `<td class="source-captain-shinobu" align="center">
          <a
            href="https://www.pixiv.net/en/artworks/74155982"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      document.head.appendChild(elementFromStr("<link rel='stylesheet' href='themes/alice-mana/theme.css' type='text/css' media='screen' />"))
    }

    if(items.Snow) {
        loadScriptOnce('snowstorm.js').then(function() {
            snowStorm.flakesMaxActive = 128;  // show more snow on screen at once
            snowStorm.useTwinkleEffect = true; // let the snow flicker in and out of view
            snowStorm.start();
        }).catch(function(error) {
            console.log(error);
        });
    }

    if(items.Sakura) {
        document.head.appendChild(elementFromStr("<link rel='stylesheet' href='sakura.css' type='text/css' media='screen' />"))
        loadScriptOnce('sakura.js').then(function() {
            window.hcSakura = new Sakura('body');
        }).catch(function(error) {
            console.log(error);
        });
    }
});
});
