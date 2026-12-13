import * as THREE from 'three'
import { court } from './art/court'
import { contactMap, athlete } from './art/athlete'
import { rooftop } from './art/rooftop'

import { strokeSide, type Frame } from './rally'

type ArtFrame = Frame & { dt: number; ball: THREE.Vector3 }

export function lightCourt(scene:THREE.Scene) {
  const sun = new THREE.DirectionalLight(0xffd5a4,3.3)
  sun.position.set(-14,14,-12)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-18,right:18,top:19,bottom:-19,near:.5,far:52})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = .028
  sun.shadow.bias = -.00024
  sun.shadow.radius = 3
  scene.add(sun,new THREE.HemisphereLight(0xffebff,0xffa09f,1.64))
  const rim = new THREE.DirectionalLight(0xfff2d5,.78)
  rim.position.set(3,4,8)
  scene.add(rim)
}

export function createArt(scene:THREE.Scene) {
  lightCourt(scene)
  court(scene)
  const train = rooftop(scene)
  const map = contactMap()
  const player = athlete(scene,true,map)
  const cpu = athlete(scene,false,map)
  return {
    update(s:ArtFrame) {
      train(s.time)
      player(s.time,s.dt,s.playerX,s.playerSwing,s.ball,
        strokeSide(s),s.windup,s.approach,s.power,s.stroke === 'backhand')
      cpu(s.time,s.dt,s.cpuX,s.cpuSwing,s.ball)
    }
  }
}
