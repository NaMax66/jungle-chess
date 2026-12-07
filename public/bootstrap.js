// Loaded as a classic script at the end of the body. Dynamic imports let us
// catch module graph failures instead of depending on a global error event.
(function(){
  var startup=window.jungleChessStartup;
  if(!startup)return;
  startup.stage('module-import');
  startup.load(function(){return import('./language.js');},'language.js');
  if(document.documentElement.getAttribute('data-mode'))startup.load(function(){return import('./app.js');},'app.js');
  else startup.load(function(){return import('./lobby.js');},'lobby.js');
})();
