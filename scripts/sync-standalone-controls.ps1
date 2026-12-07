$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$bundlePath = Join-Path $root 'standalone\game.bundle.js'
$bundle = [System.IO.File]::ReadAllText($bundlePath, [System.Text.UTF8Encoding]::new($false))

function Replace-Exact {
  param([string]$Text, [string]$Old, [string]$New, [string]$Label)
  if ($Text.Contains($New)) {
    Write-Host "  [already synced] $Label"
    return $Text
  }
  if (-not $Text.Contains($Old)) {
    throw "Could not find target snippet for: $Label"
  }
  Write-Host "  [updated] $Label"
  return $Text.Replace($Old, $New)
}

# 1. Constructor: add this.paused=!1
$bundle = Replace-Exact $bundle `
  'this.active=!1,this.phase="runner",' `
  'this.active=!1,this.paused=!1,this.phase="runner",' `
  'GameEngine constructor paused flag'

# 2. bindEvents + setPaused/togglePause + triggerJump/triggerShoot/triggerHint
$oldEvents = 'window.addEventListener("keydown",e=>{this.active&&(this.phase==="boss_seal_prompt"||document.activeElement&&document.activeElement.tagName==="INPUT"||(this.keys[e.code]=!0,this.phase==="runner"?e.code==="Space"||e.code==="ArrowUp"||e.code==="KeyW"?(e.preventDefault(),this.triggerJump()):e.code==="KeyJ"||e.code==="KeyF"?(e.preventDefault(),this.triggerShoot()):e.code==="KeyH"&&(e.preventDefault(),this.triggerHint()):this.phase==="boss_fight"&&((e.code==="ArrowUp"||e.code==="ArrowDown"||e.code==="ArrowLeft"||e.code==="ArrowRight"||e.code==="Space")&&e.preventDefault(),(e.code==="KeyJ"||e.code==="KeyF")&&(e.preventDefault(),this.triggerShoot()))))}),window.addEventListener("keyup",e=>{this.keys[e.code]=!1}),window.addEventListener("blur",()=>{this.keys={},this.pointerShooting=!1}),this.renderer.domElement.addEventListener("pointerdown",e=>{this.active&&(this.phase!=="runner"&&this.phase!=="boss_fight"||e.button===0&&(this.pointerShooting=!0,this.triggerShoot()))}),window.addEventListener("pointerup",()=>{this.pointerShooting=!1})}triggerJump(){!this.active||this.phase!=="runner"||(this.jumpBuffer=.14)}triggerShoot(){if(!this.active||this.shootCooldown>0||this.phase!=="runner"&&this.phase!=="boss_fight")return;'
$newEvents = 'window.addEventListener("keydown",e=>{this.active&&!this.paused&&(this.phase==="boss_seal_prompt"||document.activeElement&&document.activeElement.tagName==="INPUT"||(this.keys[e.code]=!0,this.phase==="runner"?e.code==="ArrowUp"||e.code==="KeyW"?(e.preventDefault(),this.triggerJump()):e.code==="KeyJ"||e.code==="KeyF"?(e.preventDefault(),this.triggerShoot()):e.code==="KeyH"&&(e.preventDefault(),this.triggerHint()):this.phase==="boss_fight"&&((e.code==="ArrowUp"||e.code==="ArrowDown"||e.code==="ArrowLeft"||e.code==="ArrowRight")&&e.preventDefault(),(e.code==="KeyJ"||e.code==="KeyF")&&(e.preventDefault(),this.triggerShoot()))))}),window.addEventListener("keyup",e=>{this.keys[e.code]=!1}),window.addEventListener("blur",()=>{this.keys={},this.pointerShooting=!1}),this.renderer.domElement.addEventListener("pointerdown",e=>{this.active&&!this.paused&&(this.phase!=="runner"&&this.phase!=="boss_fight"||e.button===0&&(this.pointerShooting=!0,this.triggerShoot()))}),window.addEventListener("pointerup",()=>{this.pointerShooting=!1})}setPaused(e){let t=!!e;if(t&&(!this.active||this.phase!=="runner"&&this.phase!=="boss_fight"))return!1;if(this.paused===t)return this.paused;return this.paused=t,this.paused&&(this.keys={},this.pointerShooting=!1),this.cb&&this.cb.onPauseChange&&this.cb.onPauseChange(this.paused),this.paused}togglePause(){return!this.active||this.phase!=="runner"&&this.phase!=="boss_fight"?!1:this.setPaused(!this.paused)}triggerJump(){!this.active||this.paused||this.phase!=="runner"||(this.jumpBuffer=.14)}triggerShoot(){if(!this.active||this.paused||this.shootCooldown>0||this.phase!=="runner"&&this.phase!=="boss_fight")return;'
$bundle = Replace-Exact $bundle $oldEvents $newEvents 'bindEvents + pause methods + triggers'

$bundle = Replace-Exact $bundle `
  'triggerHint(){if(!this.active||this.phase!=="runner")return;' `
  'triggerHint(){if(!this.active||this.paused||this.phase!=="runner")return;' `
  'triggerHint pause guard'

# 3. Reset pause in loadStage, stop, enterBossTransition, enterBossArena, enterBossSealPrompt
$bundle = Replace-Exact $bundle `
  'this.active=!0,this.emitHud()}stop(){this.active=!1,' `
  'this.active=!0,this.setPaused(!1),this.emitHud()}stop(){this.setPaused(!1),this.active=!1,' `
  'loadStage & stop pause reset'

$bundle = Replace-Exact $bundle `
  'enterBossTransition(){if(this.phase!=="runner")return;this.phase="boss_transition",' `
  'enterBossTransition(){if(this.phase!=="runner")return;this.setPaused(!1),this.phase="boss_transition",' `
  'enterBossTransition pause reset'

$bundle = Replace-Exact $bundle `
  'enterBossArena(){this.phase="boss_fight",' `
  'enterBossArena(){this.setPaused(!1),this.phase="boss_fight",' `
  'enterBossArena pause reset'

$bundle = Replace-Exact $bundle `
  'enterBossSealPrompt(){this.phase="boss_seal_prompt",' `
  'enterBossSealPrompt(){this.setPaused(!1),this.phase="boss_seal_prompt",' `
  'enterBossSealPrompt pause reset'

# 4. animate() respects this.paused
$bundle = Replace-Exact $bundle `
  'animate(){requestAnimationFrame(()=>this.animate());let e=Math.min(.05,this.clock.getDelta());this.phase==="runner"?this.active?this.update(e):this.celebrating&&this.updateCelebration(e):this.phase==="boss_transition"?this.active&&this.updateBossTransition(e):this.phase==="boss_fight"?this.active&&this.updateBossFight(e):this.phase==="boss_seal_prompt"?this.active&&this.updateBossSealPrompt(e):this.phase==="boss_sealing_anim"&&this.updateBossSealingFinale(e),this.composer.render()}' `
  'animate(){requestAnimationFrame(()=>this.animate());let e=Math.min(.05,this.clock.getDelta());this.paused||(this.phase==="runner"?this.active?this.update(e):this.celebrating&&this.updateCelebration(e):this.phase==="boss_transition"?this.active&&this.updateBossTransition(e):this.phase==="boss_fight"?this.active&&this.updateBossFight(e):this.phase==="boss_seal_prompt"?this.active&&this.updateBossSealPrompt(e):this.phase==="boss_sealing_anim"&&this.updateBossSealingFinale(e)),this.composer.render()}' `
  'animate() pause gate'

# 5. main.js els: add pause UI elements
$bundle = Replace-Exact $bundle `
  'btnMenu:document.getElementById("btn-menu"),' `
  'btnPause:document.getElementById("btn-pause"),btnMenu:document.getElementById("btn-menu"),pauseOverlay:document.getElementById("pause-overlay"),btnResume:document.getElementById("btn-resume"),btnRestartPause:document.getElementById("btn-restart-pause"),btnTitlePause:document.getElementById("btn-title-pause"),' `
  'els pause references'

# 6. Controls hint HTML in standalone main.js
$oldHints = @'
  <span><kbd>Space</kbd> / <kbd>\u2191</kbd> Jump</span>
  <span><kbd>J</kbd> / <kbd>Click</kbd> Shoot</span>
  <span><kbd>H</kbd> Hint (Max 3 \xB7 +3 Enemy Lv)</span>
`,e_=`
  <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>\u2191</kbd><kbd>\u2190</kbd><kbd>\u2193</kbd><kbd>\u2192</kbd> Move (No Jump)</span>
  <span><kbd>J</kbd> / <kbd>F</kbd> / <kbd>Click</kbd> Shoot Up</span>
  <span>Shoot drifting heal spirits for +30% HP!</span>
'@
$newHints = @'
  <span><kbd>W</kbd> / <kbd>\u2191</kbd> Jump</span>
  <span><kbd>J</kbd> / <kbd>Click</kbd> Shoot</span>
  <span><kbd>H</kbd> Hint (Max 3 \xB7 +3 Enemy Lv)</span>
  <span><kbd>Space</kbd> Pause</span>
  <span><kbd>Esc</kbd> Title</span>
`,e_=`
  <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>\u2191</kbd><kbd>\u2190</kbd><kbd>\u2193</kbd><kbd>\u2192</kbd> Move (No Jump)</span>
  <span><kbd>J</kbd> / <kbd>F</kbd> / <kbd>Click</kbd> Shoot Up</span>
  <span><kbd>Space</kbd> Pause</span>
  <span><kbd>Esc</kbd> Title</span>
'@
# Normalize LF for matching against bundle
$oldHintsNorm = $oldHints.Replace("`r`n", "`n")
$newHintsNorm = $newHints.Replace("`r`n", "`n")
$bundle = Replace-Exact $bundle $oldHintsNorm $newHintsNorm 'runner & boss controls HTML'

# 7. onPauseChange + pit gameover message
$bundle = Replace-Exact $bundle `
  'onGameOver(i,e=""){Lr=i,z.sealPromptPanel.classList.add("hidden"),z.bossHud.classList.add("hidden"),z.sealTypeInput.blur(),i==="pit"?(z.gameoverReason.textContent="FELL INTO A GAP",z.gameoverTitle.textContent="Watch the crumbled gaps!",z.gameoverSub.textContent="Falling into a glowing gap defeats you right away. Use Space (or Jump) to leap across cleanly!",' `
  'onPauseChange(i){z.pauseOverlay&&z.pauseOverlay.classList.toggle("hidden",!i),document.activeElement&&document.activeElement.tagName==="BUTTON"&&document.activeElement.blur()},onGameOver(i,e=""){Lr=i,z.pauseOverlay&&z.pauseOverlay.classList.add("hidden"),z.sealPromptPanel.classList.add("hidden"),z.bossHud.classList.add("hidden"),z.sealTypeInput.blur(),i==="pit"?(z.gameoverReason.textContent="FELL INTO A GAP",z.gameoverTitle.textContent="Watch the crumbled gaps!",z.gameoverSub.textContent="Falling into a glowing gap defeats you right away. Use W / \u2191 (or Jump) to leap across cleanly!",' `
  'onPauseChange & pit message'

# 8. Hide pauseOverlay in Ko (startStage), zu (handleRetry), ws (openMenu)
$bundle = Replace-Exact $bundle `
  'z.menuOverlay.classList.add("hidden"),z.clearOverlay.classList.add("hidden"),' `
  'z.menuOverlay.classList.add("hidden"),z.pauseOverlay&&z.pauseOverlay.classList.add("hidden"),z.clearOverlay.classList.add("hidden"),' `
  'startStage hides pauseOverlay'

$bundle = Replace-Exact $bundle `
  'function zu(){Dr(),Lr==="boss"?' `
  'function zu(){Dr(),z.pauseOverlay&&z.pauseOverlay.classList.add("hidden"),Lr==="boss"?' `
  'handleRetry hides pauseOverlay'

$bundle = Replace-Exact $bundle `
  'function ws(){Dr(),Pn.stop(),ki=null,Lr=null,z.hud.classList.add("hidden"),' `
  'function ws(){++Ou,Dr(),Pn.stop(),ki=null,Lr=null,z.pauseOverlay&&z.pauseOverlay.classList.add("hidden"),z.hud.classList.add("hidden"),' `
  'openMenu cancels pending stage & hides pauseOverlay'

# 9. Wire pause buttons & global Space/Escape keydown handler
$bundle = Replace-Exact $bundle `
  'z.btnMenu.onclick=ws;' `
  'z.btnPause&&(z.btnPause.onclick=()=>{z.btnPause.blur(),Pn.togglePause()});z.btnResume&&(z.btnResume.onclick=()=>{z.btnResume.blur(),Pn.setPaused(!1)});z.btnRestartPause&&(z.btnRestartPause.onclick=()=>{z.btnRestartPause.blur(),Pn.phase==="boss_fight"?(z.pauseOverlay&&z.pauseOverlay.classList.add("hidden"),Pn.retryBossArena()):Ko(As)});z.btnTitlePause&&(z.btnTitlePause.onclick=()=>{z.btnTitlePause.blur(),ws()});z.btnMenu.onclick=ws;' `
  'pause button handlers'

$oldGlobalKey = 'window.addEventListener("keydown",i=>{if(document.activeElement===z.sealTypeInput){i.code==="Escape"&&(z.sealTypeInput.blur(),ws());return}if(Pn.phase==="boss_seal_prompt"&&z.menuOverlay.classList.contains("hidden")){if(i.code==="Escape"){ws();return}if(i.key&&i.key.length===1&&!i.ctrlKey&&!i.metaKey&&!i.altKey){z.sealTypeInput.focus();return}}i.code==="Escape"&&z.menuOverlay.classList.contains("hidden")?ws():i.code==="KeyR"&&!z.gameoverOverlay.classList.contains("hidden")&&zu()});'
$newGlobalKey = 'window.addEventListener("keydown",i=>{if(i.code==="Escape"&&z.menuOverlay.classList.contains("hidden")){i.preventDefault(),z.sealTypeInput.blur(),document.activeElement&&document.activeElement.blur&&document.activeElement.blur(),ws();return}if(document.activeElement===z.sealTypeInput)return;if(Pn.phase==="boss_seal_prompt"&&z.menuOverlay.classList.contains("hidden")){if(i.key&&i.key.length===1&&!i.ctrlKey&&!i.metaKey&&!i.altKey){z.sealTypeInput.focus();return}}if(i.code==="Space"&&z.menuOverlay.classList.contains("hidden")&&z.clearOverlay.classList.contains("hidden")&&z.gameoverOverlay.classList.contains("hidden")&&Pn.phase!=="boss_seal_prompt"){i.preventDefault(),!i.repeat&&(document.activeElement&&document.activeElement.tagName==="BUTTON"&&document.activeElement.blur(),Pn.togglePause());return}i.code==="KeyR"&&!z.gameoverOverlay.classList.contains("hidden")&&zu()});'
$bundle = Replace-Exact $bundle $oldGlobalKey $newGlobalKey 'global Escape & Space keydown handler'

[System.IO.File]::WriteAllText($bundlePath, $bundle, [System.Text.UTF8Encoding]::new($false))
Write-Host "Successfully synced pause & Escape controls into standalone/game.bundle.js"
