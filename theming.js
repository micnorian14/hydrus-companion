//Apply theming
$(document).ready(function() {
chrome.storage.sync.get({
    ColorScheme: DEFAULT_COLOR_SCHEME,
    Snow: DEFAULT_SNOW,
    Sakura: DEFAULT_SAKURA,
    RandomTheme: DEFAULT_RANDOM_THEME,
    DisableThemeRandomization: DEFAULT_DISABLE_THEME_RANDOMIZATION
}, function(items) {
    var theme = items.ColorScheme;
    var rndThemes = items.RandomTheme.split(",");
    var rndThemesClean = [];
    var acceptedThemes = [
      'alice mana',
      'aurora',
      'avrora',
      'captain shinobu',
      'crow',
      'default',
      'facebook',
      'gacchi',
      'geocities',
      'holo',
      'illustrious',
      'javelin',
      'l337 h4x0r',
      'laffey',
      'laffey2',
      'laffeylive2d',
      'mouse',
      'night',
      'poi',
      'pout',
      'sandy',
      'sanguinius',
      'senko',
      'stars',
      'unicorn',
      'unicorn2',
      'unicorn3',
      'unicornlive2d',
      'victorious',
      'yuyushiki'
    ];
    for(var i = 0; i < rndThemes.length; i++) {
        if(acceptedThemes.indexOf(rndThemes[i].trim()) > -1) rndThemesClean.push(rndThemes[i].trim());
    }
    if(rndThemesClean.length > 0 && !items.DisableThemeRandomization) {
        theme = rndThemesClean[Math.floor(Math.random()*rndThemesClean.length)];
    }

    $('.popup #buttons + table tr td[class*="source-"]').remove()

    if(theme == 'night') {
        $("body").attr("style", "background-color:#343434; color:#c9c5bd;");
        $("#main").attr("style", "background-color:#2b2b2b; color:#c9c5bd;");
        $("a").attr("style", "color:#c9c5bd;");
        $("textarea").attr("style", "background-color:#343434; color:#c9c5bd;");
        $("select").attr("style", "background-color:#343434; color:#c9c5bd;");
        $("input").attr("style", "background-color:#343434; color:#c9c5bd;");
        $("select").attr("style", "background-color:#343434; color:#c9c5bd;");
    } else if(theme == 'l337 h4x0r') {
        $("body").attr("style", "background-color:black; color:#39FF14; font-family:monospace !important;");
        $("#main").attr("style", "background-color:black; color:#39FF14;");
        $("a").attr("style", "color:#39FF14 !important; animation: blinker 1s step-start infinite; @keyframes blinker { 50% { opacity: 0; } }");
        $("textarea").attr("style", "background-color:#191919; color:#39FF14; animation: blinker 1s step-start infinite; @keyframes blinker { 50% { opacity: 0; } }");
        $("select").attr("style", "background-color:#191919; color:#39FF14; animation: blinker 1s step-start infinite; @keyframes blinker { 50% { opacity: 0; } }");
        $("input").attr("style", "background-color:#191919; color:#39FF14; animation: blinker 1s step-start infinite; @keyframes blinker { 50% { opacity: 0; } }");
        $("button").attr("style", "background-color:#191919; color:#39FF14; font-family:monospace;");
        $("select").attr("style", "background-color:#191919; color:#39FF14; font-family:monospace;");

        (function blink() {
            $('a').fadeOut(500).fadeIn(500, blink);
            $('textarea').fadeOut(500).fadeIn(500, blink);
            $('select').fadeOut(500).fadeIn(500, blink);
            $('input').fadeOut(500).fadeIn(500, blink);
        })();
    } else if(theme == 'geocities') {
      $("head").append($("<link rel='stylesheet' href='themes/geocities/geocities.css' type='text/css' media='screen' />"));
    } else if(theme == 'senko') {
      $('.popup #buttons + table tr').append(
        `<td class="source-senko" align="center">
          <a
            href="https://www.pixiv.net/member_illust.php?mode=medium&illust_id=74662033"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      $("head").append($("<link rel='stylesheet' href='themes/senko/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'facebook') {
      $("head").append($("<link rel='stylesheet' href='themes/facebook/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'gacchi') {
      $("head").append($("<link rel='stylesheet' href='themes/gacchi/theme.css' type='text/css' media='screen' />"))
    }
    else if(theme == 'mouse') {
      $("head").append($("<link rel='stylesheet' href='themes/mouse/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'crow') {
      $("head").append($("<link rel='stylesheet' href='themes/crow/theme.css' type='text/css' media='screen' />"))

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
      $("head").append($("<link rel='stylesheet' href='themes/stars/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'poi') {
      $("head").append($("<link rel='stylesheet' href='themes/poi/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'pout') {
      $("head").append($("<link rel='stylesheet' href='themes/pout/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'victorious') {
      $("head").append($("<link rel='stylesheet' href='themes/victorious/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'illustrious') {
      $("head").append($("<link rel='stylesheet' href='themes/illustrious/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'avrora') {
      $("head").append($("<link rel='stylesheet' href='themes/avrora/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'aurora') {
      $("head").append($("<link rel='stylesheet' href='themes/aurora/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'laffey') {
      $("head").append($("<link rel='stylesheet' href='themes/laffey/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'laffey2') {
      $("head").append($("<link rel='stylesheet' href='themes/laffey2/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'unicorn') {
      $("head").append($("<link rel='stylesheet' href='themes/unicorn/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'unicorn2') {
      $("head").append($("<link rel='stylesheet' href='themes/unicorn2/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'unicorn3') {
      $("head").append($("<link rel='stylesheet' href='themes/unicorn3/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'sandy') {
      $("head").append($("<link rel='stylesheet' href='themes/sandy/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'sanguinius') {
      $('.popup #buttons + table tr').append(
        `<td class="source-sanguinius" align="center">
          <a
            href="https://www.deviantart.com/v-strozzi/art/Sanguinius-673296008"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      $("head").append($("<link rel='stylesheet' href='themes/sanguinius/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'holo') {
      $("head").append($("<link rel='stylesheet' href='themes/holo/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'javelin') {
      $("head").append($("<link rel='stylesheet' href='themes/javelin/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'laffeylive2d') {
      $("head").append($("<link rel='stylesheet' href='themes/laffeylive2d/theme.css' type='text/css' media='screen' />"))
      $(document).ready(() => {
        if($("#L2dCanvas")) {
            console.log("Initializing Live2D...");
            //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
            try {
                var v = new Viewer('themes/laffeylive2d', 'lafei_4', 600, 600, 45, 0, 45);
            } catch(error) {
                console.log(error);
            }
        }
      });
    } else if(theme == 'unicornlive2d') {
        $("head").append($("<link rel='stylesheet' href='themes/unicornlive2d/theme.css' type='text/css' media='screen' />"))
        $(document).ready(() => {
            if($("#L2dCanvas")) {
                console.log("Initializing Live2D...");
                //PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
                try {
                    var v = new Viewer('themes/unicornlive2d', 'dujiaoshou_6', 780, 600, 40, -110, -50);
                } catch(error) {
                    console.log(error);
                }
            }
        });
    } else if(theme == 'captain shinobu') {
      $('.popup #buttons + table tr').append(
        `<td class="source-captain-shinobu" align="center">
          <a
            href="https://www.pixiv.net/member_illust.php?mode=medium&illust_id=39590259"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      $("head").append($("<link rel='stylesheet' href='themes/captain-shinobu/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'yuyushiki') {
      $('.popup #buttons + table tr').append(
        `<td class="source-yuyushiki" align="center">
          <a
            href="https://yuyushiki.net"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      $("head").append($("<link rel='stylesheet' href='themes/yuyushiki/theme.css' type='text/css' media='screen' />"))
    } else if(theme == 'alice mana') {
      $('.popup #buttons + table tr').append(
        `<td class="source-captain-shinobu" align="center">
          <a
            href="https://www.pixiv.net/en/artworks/74155982"
            target="_blank"
            rel="noopener">
            Image Source
          </a>
        </td>`
      )
      $("head").append($("<link rel='stylesheet' href='themes/alice-mana/theme.css' type='text/css' media='screen' />"))
    }

    if(items.Snow) {
        snowStorm.flakesMaxActive = 128;  // show more snow on screen at once
        snowStorm.useTwinkleEffect = true; // let the snow flicker in and out of view
        snowStorm.start();
    }

    if(items.Sakura) {
        $("head").append($("<link rel='stylesheet' href='sakura.css' type='text/css' media='screen' />"))
        var sakura = new Sakura('body');
    }
});
});
