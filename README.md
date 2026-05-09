---
title: Building Lifespan Prediction System
emoji: 🏗️
colorFrom: blue
colorTo: gray
app_port: 3000
---

# 🏗️ AI-Based Building Lifespan Prediction System

This is an AI-powered full-stack web application designed to estimate the structural longevity and viability of buildings. It analyzes key architectural, material, and environmental data to provide real-time, AI-driven architectural insights.

## 🚀 Overview
The system utilizes a **Next.js** frontend and a **FastAPI** backend. It was built as part of the **AMD Developer Hackathon** to demonstrate high-performance AI agents using the **Qwen** model series.

## 🛠️ Technology Stack
*   **Frontend:** Next.js
*   **Backend:** FastAPI
*   **AI Logic:** Groq API / Qwen-2.5-72B
*   **Deployment:** Local or cloud host

## ⚙️ Configuration
To run this project, ensure you set the following environment variable for the frontend:

*   `NEXT_PUBLIC_BACKEND_URL`: The URL of your FastAPI backend.

## 🏃 How to Run Locally
1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install