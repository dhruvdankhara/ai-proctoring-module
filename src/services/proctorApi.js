import axios from "axios";

export const sendViolation = async (data) => {
  console.log("Sending to backend:", data);
  return axios.post("/api/proctor/log", data);
};
