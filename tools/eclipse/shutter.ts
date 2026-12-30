import type {Game} from '../../src/game'
import type {FlightPlan} from '../../src/voyage/types'

// A 60 Hz operator on a 120 Hz mouse. Stick values and digital edges
// belong to the whole frame. Deliver each mouse delta as two equal real
// inputs. This matters during a pan, where applying it all before the
// first sample would settle the eye for the rest of the exposure.
export class Shutter {
  private dx=0
  private dy=0
  constructor(private game:Game,private pilot:FlightPlan){
    const look=game.look.bind(game)
    this.mouse=(x,y)=>{
      this.dx+=x*.5
      this.dy+=y*.5
      look(x*.5,y*.5)
    }
  }
  private mouse:(x:number,y:number)=>void
  operate(){
    this.dx=this.dy=0
    const g=this.game
    const look=g.look
    g.look=this.mouse
    try{this.pilot.tick(g,1/60)}
    finally{g.look=look}
  }
  roll(){
    if(this.dx||this.dy)this.game.look(this.dx,this.dy)
  }
}
