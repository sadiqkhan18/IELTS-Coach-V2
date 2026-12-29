import React from "react";
import AuthLayout from "./AuthForm";
import { StudyLamp } from "./art";
import Background from "./Background";
import "./SignIn.css";

export default function SignIn(props) {
  return <AuthLayout {...props} theme="lamp" background={<Background />} art={<StudyLamp />} />;
}
