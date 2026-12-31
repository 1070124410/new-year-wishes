import {handleWishes} from "./wishes"
export default {
  fetch(request:Request, env:{DB:D1Database}){
    return handleWishes(request, env.DB)
  }
}
