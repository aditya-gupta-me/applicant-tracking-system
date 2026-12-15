import { api } from "@/api/api";
import AppHeader from "../UI/AppHeader";
import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";

export default function JoinOrganization() {
    const { inviteToken } = useParams();
    const [error, setError] = useState("");

    useEffect(() => {
        if(!inviteToken) {
            return;
        }

        let isMounted = true;

        async function joinOrganization() {
            try {
                    const res = await api.post('api/organization/join', {
                    inviteToken,
                });

                if(isMounted) {
                    alert(res.data.message);
                }
            } catch(error) {
                console.error("Unable to join organization:", error);

                if(isMounted) {
                    if(axios.isAxiosError<{ error?: string }>(error)) {
                        setError(error.response?.data.error ?? "Unable to join organization.");
                    } else {
                        setError("Unable to join organization.");
                    }
                }
            }
        }

        void joinOrganization();

        return () => {
            isMounted = false;
        }
    }, [inviteToken]);
    return (
        <>
        <AppHeader/>
        {/* TODO: To remove the below line in prod */}
        <p>
            The params are: {inviteToken}
        </p>

        {error && <p>{error}</p>}
        </>
    )
}