import { signIn } from "../api.js";

export default function SignInPrompt({ what }) {
  return (
    <div className="signin-prompt">
      <p>Sign in with Google to {what}.</p>
      <button onClick={signIn}>Sign in with Google</button>
    </div>
  );
}
