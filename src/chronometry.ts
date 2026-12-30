import type {Game} from './game'

// The 12-second dial and its two escapements are audible only near the
// helmet. Time control applies to the gold escapement. Keeping the latest
// signed crossing prevents repeat ticks when the local history runs out.
export class Escapements{
  private inReach=false
  private personal=0
  private local=0
  private last=-1
  private realm=''
  update(g:Game){
    const realm=g.mission?.id??''
    const nearby=(g.spatial?!!g.spatial.reading:g.raiseWrist>.72)&&!g.changingChapter
    if(nearby&&this.inReach&&this.realm===realm){
      if(Math.floor(g.elapsed+1e-8)!==this.personal)g.cue('watch',undefined,undefined,5)
      const crossing=Math.floor((g.mission?.dialEpoch??g.world)+1e-8)
      if(crossing!==this.local&&g.now-this.last>.108){
        g.cue('watch',undefined,undefined,crossing>this.local?6:7)
        this.last=g.now
      }
    }
    if(nearby!==this.inReach&&!g.changingChapter&&!g.spatial){
      g.cue('watch',undefined,undefined,nearby?8:9)
    }
    this.inReach=nearby
    this.realm=realm
    this.personal=Math.floor(g.elapsed+1e-8)
    this.local=Math.floor((g.mission?.dialEpoch??g.world)+1e-8)
  }
}
