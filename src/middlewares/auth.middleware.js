// Backend/src/middlewares/auth.middleware.js
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'FirmaSecretaSena2026';

export const verificarToken = (req, res, next) => {
    // 1. Buscamos el token en la cookie (App Web) o en el header Authorization (Postman / respaldo)
    let token = req.cookies?.token_sesion;

    if (!token && req.headers['authorization']) {
        const authHeader = req.headers['authorization'];
        token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
    }

    // 2. Si no hay token en ningún lado, denegamos el acceso
    if (!token) {
        return res.status(403).json({
            status: 'error',
            message: 'Acceso denegado. No se proporcionó un token de seguridad.'
        });
    }

    try {
        // 3. Verificamos la firma del token y adjuntamos el usuario a la petición
        const verificado = jwt.verify(token, JWT_SECRET);
        req.usuario = verificado;
        return next();
    } catch (error) {
        return res.status(401).json({
            status: 'error',
            message: 'Token inválido o expirado.'
        });
    }
};

export const esAdmin = (req, res, next) => {
    if (!req.usuario || Number(req.usuario.id_rol) !== 1) {
        return res.status(403).json({
            status: 'error',
            message: 'Acceso denegado. Se requieren permisos de administrador.'
        });
    }
    return next();
};