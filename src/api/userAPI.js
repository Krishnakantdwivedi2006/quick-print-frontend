import axios from "axios";
import { BASE_URL } from "../utils/backend";

const userAPI = axios.create({
    baseURL: BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});


export const createPrintRequest = async (data) => {
    return userAPI.post("/user/create-print-request", data);
} 
