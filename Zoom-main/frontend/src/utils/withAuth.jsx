import { useEffect } from "react";
import { useNavigate } from "react-router-dom"

const withAuth = (WrappedComponent) => {
    const AuthComponent = (props) => {
        const router = useNavigate();

        const isAuthenticated = !!sessionStorage.getItem("token");

        useEffect(() => {
            if (!isAuthenticated) {
                router("/auth", { replace: true })
            }
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [isAuthenticated])

        return isAuthenticated ? <WrappedComponent {...props} /> : null
    }

    return AuthComponent;
}

export default withAuth;