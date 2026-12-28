import express from "express"
import dotenv from "dotenv"
import connectDB from "./lib/db.js"
import User from "./model/user.model.js"
import Redis from "ioredis"
import jwt from "jsonwebtoken"
import bcrypt from "bcryptjs"
import cookieParser from "cookie-parser"
import rateLimitter from "./middleware/ratelimit.js"
dotenv.config()

const port = process.env.PORT || 8000
const app = express()

export const redis = new Redis(process.env.REDIS_URI)

app.use(express.json())
app.use(cookieParser())

app.get("/", (req, res) => {
    return res.status(200).json({
        message: "hello from Redis Next Phase"
    })
})
//Without Queue (BULL MQ)
app.post("/create", async (req, res) => {
    const { name, email, password } = req.body

    const user = await User.create({
        name, email, password
    })
    await sendEmail()
    await redis.del("user:all")
    
    await emailQueue.add("send-email",{email})      //add job
    return res.json(user)
})

app.get("/get", rateLimitter, async (req, res) => {
    const user = await User.find({})
    return res.json(user)
})

app.get("/get-with-redis", async (req, res) => {
    const catched = await redis.get("user:all")

    if (catched) {
        return res.json(JSON.parse(catched))
    }

    const user = await User.find({})

    await redis.set("user:all", JSON.stringify(user))

    return res.json(user)
})

app.post("/send-otp",async(req,res)=>{
    const{email}=req.body

    const otp=Math.floor(1000000+Math.random()*900000).toString()
    await redis.set(`otp:${email}`,otp,"EX",30)

    return res.json({otp})
})

app.post("/verify-otp",async(req,res)=>{
    const{email,otp}=req.body

    const catchedOtp=await redis.get(`otp:${email}`)
    if(!catchedOtp){
        return res.status(400).json({"message":"otp not found or has been expired"})
    }

    if(catchedOtp!=otp){
        return res.status(400).json({"message":"incorrect otp"})
    }
    
    await redis.del(`otp:${email}`)
    return res.json({message:"otp verified"})
})

app.post("/register", async (req, res) => {
    const { name, email, password } = req.body

    const existingUser = await User.findOne({ email })

    if (existingUser) {
        return res.status(400).json({
            message: "User already exists"
        })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await User.create({
        name,
        email,
        password: hashedPassword
    })

    await redis.del("user:all")

    return res.status(201).json({
        message: "User registered successfully",
        userId: user._id
    })
})

app.post("/login", async (req, res) => {
    const { email, password } = req.body

    const user = await User.findOne({ email })

    if (!user) {
        return res.status(404).json({
            message: "User not found"
        })
    }

    const isMatch = await bcrypt.compare(
        password, user.password
    )

    if (!isMatch) {
        return res.status(401).json({
            message: "Invalid password"
        })
    }

    // Generate JWT
    const token = jwt.sign(
        { userId: user._id },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    )

    // Store session in Redis
    await redis.set(
        `session:${user._id}`,
        token,
        "EX",
        3600
    )

    // Send cookie to browser
    res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 3600000
    })

    return res.json({
        message: "Login successful"
    })
})

//logout
app.post("/logout", async (req, res) => {
    try {
        const user = jwt.verify(req.cookies.token, process.env.JWT_SECRET)

        await redis.del(`session:${user.userId}`)
        res.clearCookie("token", { path: "/" })

        return res.json({ message: "Logged out successfully" })
    } catch {
        return res.status(401).json({ message: "Invalid or expired token" })
    }
})

app.listen(port, () => {
    connectDB()
    console.log(`Server started ${port}`)
})