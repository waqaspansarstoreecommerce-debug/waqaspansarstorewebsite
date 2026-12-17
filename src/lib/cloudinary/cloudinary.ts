import { v2 as cloudinary } from "cloudinary";
import { getServerEnv } from "@/config/env";

const serverEnv = getServerEnv();

cloudinary.config({
  cloud_name: serverEnv.CLOUDINARY_CLOUD_NAME,
  api_key: serverEnv.CLOUDINARY_API_KEY,
  api_secret: serverEnv.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };
