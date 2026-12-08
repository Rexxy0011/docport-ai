import React, { useContext, useEffect, useMemo } from "react";
import { AppContext } from "../context/AppContext";

const ELEVENLABS_SCRIPT_ID = "elevenlabs-convai-widget-script";
const ELEVENLABS_SCRIPT_SRC =
  "https://unpkg.com/@elevenlabs/convai-widget-embed";

const VoiceAssistantWidget = () => {
  const { token, userData } = useContext(AppContext);
  const agentId = import.meta.env.VITE_ELEVENLABS_AGENT_ID;

  useEffect(() => {
    if (!agentId) return;
    if (document.getElementById(ELEVENLABS_SCRIPT_ID)) return;

    const script = document.createElement("script");
    script.id = ELEVENLABS_SCRIPT_ID;
    script.src = ELEVENLABS_SCRIPT_SRC;
    script.async = true;
    script.type = "text/javascript";
    document.body.appendChild(script);
  }, [agentId]);

  const dynamicVariables = useMemo(() => {
    const phone =
      userData?.phone && userData.phone !== "000000000" ? userData.phone : "";
    return JSON.stringify({
      patient_name: userData?.name || "",
      patient_email: userData?.email || "",
      patient_phone: phone,
      is_authenticated: token && userData ? "true" : "false",
    });
  }, [token, userData]);

  if (!agentId) return null;

  return (
    <elevenlabs-convai
      agent-id={agentId}
      dynamic-variables={dynamicVariables}
      dismissible="true"
      show-resize-button="true"
      mobile-fullscreen="false"
    />
  );
};

export default VoiceAssistantWidget;
