import express from "express"
import dotenv from "dotenv"
import connectDB from "./lib/db.js"
import User from "./model/user.model.js"
import Redis from "ioredis"

dotenv.config()

const port = process.env.PORT || 5000
const app = express()

const redis = new Redis(process.env.REDIS_URI)
app.use(express.json())

app.get("/", (req,res)=>{
    return res.status(200).json({message:"hello from Redis Next Phase"})
})

app.post("/create", async (req,res)=>{
    const{name,email,password}=req.body
    const user = await User.create({
        name,email,password
    })
    return res.json(user)
})

app.get("/create", async (req,res)=>{
    const user = await User.find({})
    return res.json(user)
})

app.get("/get-with-redis",async(res,req)=>{
    const catched=redis.get("user:all")

    if(catched){
        return res.json(catched)
    }

    const user=await User.find({})
    await redis.set("user:all",JSON.stringify(user))

    return res.json(user)
})
app.listen(port,()=>{
    connectDB()
    console.log(`Server started ${port}`)
})