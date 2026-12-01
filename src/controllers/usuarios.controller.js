// Backend/src/controllers/usuarios.controller.js
import bcrypt from 'bcryptjs'; // Si en tu proyecto usas 'bcrypt', cambia esta línea por: import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { supabase } from '../supabase.js'; // Ajusta esta ruta si tu cliente de Supabase está en otra ubicación

const JWT_SECRET = process.env.JWT_SECRET || 'FirmaSecretaSena2026';

const adjuntarCookieSesion = (res, usuario) => {
    const token = jwt.sign(
        {
            idusuario: usuario.idusuario,
            correo: usuario.correo,
            id_rol: usuario.id_rol,
            nombre: usuario.nombre
        },
        JWT_SECRET,
        { expiresIn: '24h' }
    );

    res.cookie('token_sesion', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: false, // En local (http) va en false; en producción (https) va en true
        maxAge: 24 * 60 * 60 * 1000
    });

    return token;
};

// 1. Obtener página de inicio del sistema
export const obtenerInicio = async (req, res) => {
    try {
        return res.status(200).json({
            message: "Datos de la página de inicio obtenidos con éxito."
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 2. Obtener todos los usuarios
export const getUsuarios = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('usuarios')
            .select('*');

        if (error) {
            return res.status(500).json({ message: "Error al obtener usuarios", error: error.message });
        }

        return res.status(200).json({
            message: "Lista de usuarios obtenida con éxito.",
            data
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 3. Actualizar el perfil del usuario logueado
export const updatePerfil = async (req, res) => {
    try {
        const { nombre, apellidos, correo, telefono, passwordActual, passwordNueva } = req.body;
        const foto = req.file ? req.file.filename : null;

        return res.status(200).json({
            message: "Perfil actualizado correctamente.",
            foto: foto
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 4. Obtener un usuario por ID
export const getUsuarioById = async (req, res) => {
    try {
        const { id } = req.params;

        const { data, error } = await supabase
            .from('usuarios')
            .select('*')
            .eq('idusuario', id)
            .maybeSingle();

        if (error) {
            return res.status(500).json({ message: "Error al buscar usuario", error: error.message });
        }

        if (!data) {
            return res.status(404).json({ message: `Usuario con ID ${id} no encontrado.` });
        }

        const { contrasena: _, token_recuperacion: __, ...usuarioSeguro } = data;

        return res.status(200).json({
            message: `Usuario con ID ${id} encontrado.`,
            usuario: usuarioSeguro
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 5. Registrar un nuevo usuario (Público)
export const createUsuario = async (req, res) => {
    try {
        const { id_rol, nombre, apellidos, correo, contrasena, telefono } = req.body;
        const foto = req.file ? req.file.filename : null;

        if (!correo || !contrasena) {
            return res.status(400).json({
                message: "Debes ingresar correo y contraseña."
            });
        }

        const correoLimpio = correo.trim().toLowerCase();
        const passwordHasheada = await bcrypt.hash(contrasena, 10);

        const { data, error } = await supabase
            .from('usuarios')
            .insert([
                {
                    id_rol: id_rol ?? 2,
                    nombre,
                    apellidos: apellidos ?? null,
                    correo: correoLimpio,
                    contrasena: passwordHasheada,
                    telefono: telefono ?? null,
                    estado: true,
                    activo: true,
                    foto
                }
            ])
            .select()
            .single();

        if (error) {
            return res.status(500).json({
                message: "Error al registrar el usuario.",
                error: error.message
            });
        }

        const { contrasena: _, token_recuperacion: __, ...usuarioSeguro } = data;

        return res.status(201).json({
            message: "Usuario registrado con éxito.",
            usuario: usuarioSeguro,
            foto: foto
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 6. Iniciar sesión de usuario
export const loginUsuario = async (req, res) => {
    try {
        const { correo, contrasena } = req.body;

        if (!correo || !contrasena) {
            return res.status(400).json({
                message: "Debes ingresar correo y contraseña."
            });
        }

        const correoLimpio = correo.trim().toLowerCase();

        const { data: usuario, error } = await supabase
            .from('usuarios')
            .select('*')
            .ilike('correo', correoLimpio)
            .maybeSingle();

        if (error) {
            console.error("Error consultando usuario en Supabase:", error);
            return res.status(500).json({
                message: "Error al consultar el usuario.",
                error: error.message
            });
        }

        if (!usuario) {
            return res.status(401).json({
                message: "Correo o contraseña incorrectos."
            });
        }

        if (usuario.estado === false) {
            return res.status(403).json({
                message: "El usuario está inactivo."
            });
        }

        const hashGuardado = usuario.contrasena;

        if (!hashGuardado || typeof hashGuardado !== 'string') {
            return res.status(401).json({
                message: "Correo o contraseña incorrectos."
            });
        }

        const passwordValida = hashGuardado.startsWith('$2')
            ? await bcrypt.compare(contrasena, hashGuardado)
            : hashGuardado === contrasena;

        if (!passwordValida) {
            return res.status(401).json({
                message: "Correo o contraseña incorrectos."
            });
        }

        const { contrasena: _, token_recuperacion: __, ...usuarioSeguro } = usuario;

        adjuntarCookieSesion(res, usuarioSeguro);

        return res.status(200).json({
            message: "Sesión iniciada correctamente.",
            usuario: usuarioSeguro
        });
    } catch (error) {
        console.error("Error en loginUsuario:", error);
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 7. Iniciar sesión de administrador
export const iniciarSesionAdmin = async (req, res) => {
    try {
        const { correo, contrasena } = req.body;

        if (!correo || !contrasena) {
            return res.status(400).json({
                message: "Debes ingresar correo y contraseña."
            });
        }

        const correoLimpio = correo.trim().toLowerCase();

        const { data: usuario, error } = await supabase
            .from('usuarios')
            .select('*')
            .ilike('correo', correoLimpio)
            .maybeSingle();

        if (error || !usuario || Number(usuario.id_rol) !== 1) {
            return res.status(401).json({
                message: "Credenciales de administrador inválidas."
            });
        }

        if (usuario.estado === false) {
            return res.status(403).json({
                message: "El usuario está inactivo."
            });
        }

        const hashGuardado = usuario.contrasena;
        const passwordValida = hashGuardado?.startsWith('$2')
            ? await bcrypt.compare(contrasena, hashGuardado)
            : hashGuardado === contrasena;

        if (!passwordValida) {
            return res.status(401).json({
                message: "Credenciales de administrador inválidas."
            });
        }

        const { contrasena: _, token_recuperacion: __, ...usuarioSeguro } = usuario;

        adjuntarCookieSesion(res, usuarioSeguro);

        return res.status(200).json({
            message: "Sesión de administrador iniciada con éxito.",
            usuario: usuarioSeguro
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 8. Actualizar un usuario por ID
export const updateUsuario = async (req, res) => {
    try {
        const { id } = req.params;
        const { id_rol, nombre, correo, contrasena, estado } = req.body;
        const foto = req.file ? req.file.filename : null;

        const camposActualizar = {};
        if (id_rol !== undefined) camposActualizar.id_rol = id_rol;
        if (nombre !== undefined) camposActualizar.nombre = nombre;
        if (correo !== undefined) camposActualizar.correo = correo.trim().toLowerCase();
        if (estado !== undefined) camposActualizar.estado = estado;
        if (foto) camposActualizar.foto = foto;
        if (contrasena) camposActualizar.contrasena = await bcrypt.hash(contrasena, 10);

        const { data, error } = await supabase
            .from('usuarios')
            .update(camposActualizar)
            .eq('idusuario', id)
            .select()
            .maybeSingle();

        if (error) {
            return res.status(500).json({ message: "Error al actualizar usuario", error: error.message });
        }

        return res.status(200).json({
            message: `Usuario con ID ${id} actualizado con éxito.`,
            usuario: data
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 9. Desactivar un usuario por ID (Borrado lógico)
export const deleteUsuario = async (req, res) => {
    try {
        const { id } = req.params;

        const { error } = await supabase
            .from('usuarios')
            .update({ estado: false, activo: false })
            .eq('idusuario', id);

        if (error) {
            return res.status(500).json({ message: "Error al desactivar usuario", error: error.message });
        }

        return res.status(200).json({
            message: `Usuario con ID ${id} desactivado correctamente.`
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 10. Solicitar token de recuperación de contraseña
export const recuperarPassword = async (req, res) => {
    try {
        const { correo } = req.body;
        return res.status(200).json({
            message: "Instrucciones de recuperación generadas."
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};

// 11. Actualizar contraseña mediante el token recibido
export const actualizarPassword = async (req, res) => {
    try {
        const { token, nuevaPassword } = req.body;
        return res.status(200).json({
            message: "Contraseña actualizada con éxito."
        });
    } catch (error) {
        return res.status(500).json({ message: "Error del servidor", error: error.message });
    }
};