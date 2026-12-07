$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$wizardPath = Join-Path $root 'src\game\PlayerWizard.js'
$bundlePath = Join-Path $root 'standalone\game.bundle.js'

$wizardSrc = [System.IO.File]::ReadAllText($wizardPath, [System.Text.UTF8Encoding]::new($false))
# Strip ES module `export ` keywords so it works cleanly inside the standalone IIFE
$wizardInline = [regex]::Replace($wizardSrc, '(?m)^export\s+', '')

$shim = @"
/*__PLAYER_WIZARD_START__*/
const __THREE_WIZ__={Group:Ce,Mesh:k,MeshToonMaterial:vt,MeshBasicMaterial:Se,MeshStandardMaterial:Ri,Color:Q,Vector3:C,Vector2:ie,SplineCurve:Si,LatheGeometry:ps,CatmullRomCurve3:ds,TubeGeometry:hr,TorusGeometry:qt,CapsuleGeometry:Ti,SphereGeometry:Ft,CylinderGeometry:pt,ConeGeometry:Gt,OctahedronGeometry:Dt,BoxGeometry:Ze,CircleGeometry:kn,BufferGeometry:xt,Float32BufferAttribute:Ue,CanvasTexture:js,DoubleSide:lt,BackSide:Ct,SRGBColorSpace:Rt,RepeatWrapping:la,ClampToEdgeWrapping:ti,AdditiveBlending:Ba,MathUtils:ke};
$wizardInline
/*__PLAYER_WIZARD_END__*/
"@

$bundle = [System.IO.File]::ReadAllText($bundlePath, [System.Text.UTF8Encoding]::new($false))

# 1. Inject or update the PlayerWizard block right before `var $o=class{`
$startTag = '/*__PLAYER_WIZARD_START__*/'
$endTag = '/*__PLAYER_WIZARD_END__*/'
if ($bundle.Contains($startTag) -and $bundle.Contains($endTag)) {
  $i0 = $bundle.IndexOf($startTag)
  $i1 = $bundle.IndexOf($endTag) + $endTag.Length
  $bundle = $bundle.Substring(0, $i0) + $shim.Trim() + $bundle.Substring($i1)
} else {
  $anchor = 'var $o=class{'
  $idx = $bundle.IndexOf($anchor)
  if ($idx -lt 0) { throw "Could not find GameEngine class anchor in standalone/game.bundle.js" }
  $bundle = $bundle.Substring(0, $idx) + $shim.Trim() + "`n" + $bundle.Substring($idx)
}

# Helper for exact replacement (only runs if target is still in original unpatched form)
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

# 2. Replace buildPlayer()
$oldBuildStart = 'buildPlayer(){let e=new Ce,'
$oldBuildEnd = 'this.playerShadow.rotation.x=-Math.PI/2,this.scene.add(this.playerShadow)}'
$newBuild = 'buildPlayer(){this.playerRig=createPlayerWizard(__THREE_WIZ__,xn,this.toonMap),this.player=this.playerRig.root,this.playerShadow=this.playerRig.shadow,this.scene.add(this.player),this.scene.add(this.playerShadow)}'
if (-not $bundle.Contains($newBuild)) {
  $b0 = $bundle.IndexOf($oldBuildStart)
  $b1 = $bundle.IndexOf($oldBuildEnd, $b0)
  if ($b0 -lt 0 -or $b1 -lt 0) { throw "Could not locate buildPlayer() in standalone bundle" }
  $bundle = $bundle.Substring(0, $b0) + $newBuild + $bundle.Substring($b1 + $oldBuildEnd.Length)
  Write-Host "  [updated] buildPlayer()"
} else {
  Write-Host "  [already synced] buildPlayer()"
}

# 3. Replace pose resets (loadStage & enterBossArena)
$bundle = Replace-Exact $bundle `
  'this.mageBody.position.set(0,0,0),this.mageBody.rotation.set(0,0,0),this.leftArm.rotation.set(0,0,0),this.rightArm.rotation.set(0,0,0)' `
  'resetPlayerWizardPose(this.playerRig)' `
  'resetPlayerWizardPose (loadStage & enterBossArena)'

# 4. Replace updateCelebration animation
$bundle = Replace-Exact $bundle `
  'this.mageBody.rotation.z=0,this.mageBody.position.y=0,this.leftArm.rotation.x=-2.45,this.leftArm.rotation.z=-.22,this.rightArm.rotation.x=-2.25,this.rightArm.rotation.z=.22,this.leftLeg.rotation.x=Math.sin(t*7)*.25,this.rightLeg.rotation.x=-Math.sin(t*7)*.25,this.cape.rotation.x=-.44-Math.sin(t*14)*.12,this.hoodTip.rotation.x=-.26-Math.sin(t*16)*.1,this.beltTail.rotation.x=-.65-Math.sin(t*16)*.2,this.beltTail.rotation.z=-.58,this.wandCrystal.rotation.y+=e*8.5,this.wandHalo.rotation.z+=e*7.5,' `
  'animatePlayerWizard(this.playerRig,"celebration",{t,elapsed:this.elapsed,hop:s},e),' `
  'updateCelebration'

# 5. Replace runner update animation
$oldRunner = ',this.mageBody.rotation.z=this.strafeLean,this.headGroup.rotation.z=this.strafeLean*.45;let u=n?8:15,d=n?.35:.55,f=n?8:13,g=this.grounded?0:.24;if(this.grounded){let w=Math.sin(this.elapsed*u)*d;this.leftLeg.rotation.x=w,this.rightLeg.rotation.x=-w,this.leftArm.rotation.x=-w*.7,this.leftArm.rotation.z=0,this.mageBody.position.y=Math.abs(Math.cos(this.elapsed*u))*.045}else this.leftLeg.rotation.x*=.82,this.rightLeg.rotation.x*=.82,this.leftArm.rotation.x*=.82,this.leftArm.rotation.z=-.18,this.mageBody.position.y*=.82;let y=this.castAnimTimer>0?Math.sin(this.castAnimTimer/.22*Math.PI):0;if(this.rightArm.rotation.x=-.08*Math.sin(this.elapsed*u)-y*.48,this.rightArm.rotation.z=0,this.wandCrystal.rotation.y+=e*(2.4+y*10),this.wandCrystal.scale.set(.75+y*.25,2+y*.45,.75+y*.25),this.wandHalo.rotation.z+=e*(2.8+y*12),this.wandHalo.scale.setScalar(1+y*.4),this.cape.rotation.x=-.26-g-Math.sin(this.elapsed*f)*.08,this.hoodTip.rotation.x=-.15-g*.5-Math.sin(this.elapsed*(f+1))*.06,this.beltTail.rotation.x=-.45-g*1.1-Math.sin(this.elapsed*(f+2))*.18,this.beltTail.rotation.z=-.52-Math.cos(this.elapsed*f)*.14,c>-100){'
$newRunner = ';let y=this.castAnimTimer>0?Math.sin(this.castAnimTimer/.22*Math.PI):0;animatePlayerWizard(this.playerRig,"runner",{elapsed:this.elapsed,strafeLean:this.strafeLean,grounded:this.grounded,slowing:n,castPulse:y},e);if(c>-100){'
if ($bundle.Contains(',let y=this.castAnimTimer>0?Math.sin(this.castAnimTimer/.22*Math.PI):0;animatePlayerWizard')) {
  $bundle = $bundle.Replace(',let y=this.castAnimTimer>0?Math.sin(this.castAnimTimer/.22*Math.PI):0;animatePlayerWizard', ';let y=this.castAnimTimer>0?Math.sin(this.castAnimTimer/.22*Math.PI):0;animatePlayerWizard')
  Write-Host "  [fixed] runner update() semicolon"
} else {
  $bundle = Replace-Exact $bundle $oldRunner $newRunner 'runner update()'
}

# 6. Replace updateBossTransition animation
$bundle = Replace-Exact $bundle `
  'this.leftArm.rotation.x=-2.1,this.rightArm.rotation.x=-2.2,this.wandCrystal.rotation.y+=e*9,this.wandHalo.rotation.z+=e*8,' `
  'animatePlayerWizard(this.playerRig,"boss_transition",{t,elapsed:this.elapsed},e),' `
  'updateBossTransition'

# 7. Replace updateBossFight animation
$oldBossFight = 'this.mageBody.rotation.z=this.strafeLean,this.headGroup.rotation.z=this.strafeLean*.4,s){let c=Math.sin(this.elapsed*14)*.48;this.leftLeg.rotation.x=c,this.rightLeg.rotation.x=-c,this.leftArm.rotation.x=-c*.6,this.mageBody.position.y=Math.abs(Math.cos(this.elapsed*14))*.04}else this.leftLeg.rotation.x*=.82,this.rightLeg.rotation.x*=.82,this.leftArm.rotation.x*=.82,this.mageBody.position.y=Math.sin(this.elapsed*3.5)*.02;let r=this.castAnimTimer>0?Math.sin(this.castAnimTimer/.22*Math.PI):0;this.rightArm.rotation.x=-.15-r*.52,this.rightArm.rotation.z=0,this.wandCrystal.rotation.y+=e*(2.6+r*10),this.wandCrystal.scale.set(.75+r*.25,2+r*.45,.75+r*.25),this.wandHalo.rotation.z+=e*(3+r*12),this.wandHalo.scale.setScalar(1+r*.4),this.cape.rotation.x=-.22-Math.sin(this.elapsed*10)*.07,this.hoodTip.rotation.x=-.14-Math.sin(this.elapsed*11)*.05,this.beltTail.rotation.x=-.42-Math.sin(this.elapsed*12)*.12,'
$newBossFight = 'true){let r=this.castAnimTimer>0?Math.sin(this.castAnimTimer/.22*Math.PI):0;animatePlayerWizard(this.playerRig,"boss_fight",{elapsed:this.elapsed,strafeLean:this.strafeLean,moving:s,castPulse:r},e)}'
$bundle = Replace-Exact $bundle $oldBossFight $newBossFight 'updateBossFight'

# Fix comma right after the replaced if-block in updateBossFight (the next statement is `this.playerShadow&&(...)`)
$bundle = Replace-Exact $bundle `
  'animatePlayerWizard(this.playerRig,"boss_fight",{elapsed:this.elapsed,strafeLean:this.strafeLean,moving:s,castPulse:r},e)}this.playerShadow&&' `
  'animatePlayerWizard(this.playerRig,"boss_fight",{elapsed:this.elapsed,strafeLean:this.strafeLean,moving:s,castPulse:r},e)}this.playerShadow&&' `
  'updateBossFight block boundary'

# 8. Replace updateBossSealPrompt animation
$bundle = Replace-Exact $bundle `
  'this.leftLeg.rotation.x*=.85,this.rightLeg.rotation.x*=.85,this.leftArm.rotation.x=-.35,this.rightArm.rotation.x=-1.15,this.wandCrystal.rotation.y+=e*4.5,this.wandHalo.rotation.z+=e*4,' `
  'animatePlayerWizard(this.playerRig,"boss_seal_prompt",{elapsed:this.elapsed},e),' `
  'updateBossSealPrompt'

# 9. Replace updateBossSealingFinale animation
$bundle = Replace-Exact $bundle `
  'this.leftArm.rotation.x=-2.4,this.rightArm.rotation.x=-2.3,this.wandCrystal.rotation.y+=e*10,this.wandHalo.rotation.z+=e*9,' `
  'animatePlayerWizard(this.playerRig,"boss_sealing_anim",{t,elapsed:this.elapsed},e),' `
  'updateBossSealingFinale'

[System.IO.File]::WriteAllText($bundlePath, $bundle, [System.Text.UTF8Encoding]::new($false))
Write-Host "Successfully synced PlayerWizard into standalone/game.bundle.js"
