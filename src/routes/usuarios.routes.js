import { Router } from 'express';
import { 
    getUsuarios, 
    getUsuarioById, 
    createUsuario, 
    updateUsuario, 
    deleteUsuario, 
    loginUsuario, 
    updatePerfil, 
    recuperarPassword, 
    actualizarPassword 
} from '../controllers/usuarios.controller.js';
// Importa tu middleware de autenticación si lo usas en perfil (ej. verificarToken)
// import { verificarToken } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * @swagger
 * /api/usuarios:
 *   get:
 *     summary: Obtener todos los usuarios (Activos e Inactivos)
 *     tags: [Usuarios]
 *     responses:
 *       200:
 *         description: Lista de usuarios obtenida con éxito.
 *       500:
 *         description: Error del servidor.
 *   post:
 *     summary: HU02 - Registrar un nuevo usuario (con opción de foto)
 *     tags: [Usuarios]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - nombre
 *               - correo
 *               - contrasena
 *             properties:
 *               id_rol:
 *                 type: integer
 *                 example: 2
 *               nombre:
 *                 type: string
 *                 example: "Ana Gómez"
 *               correo:
 *                 type: string
 *                 example: "ana@mail.com"
 *               contrasena:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       201:
 *         description: Usuario registrado con éxito.
 *       500:
 *         description: Error del servidor.
 */
router.get('/usuarios', getUsuarios);
router.post('/usuarios', createUsuario);

/**
 * @swagger
 * /api/usuarios/{id}:
 *   get:
 *     summary: Buscar un usuario por su ID
 *     tags: [Usuarios]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del usuario
 *     responses:
 *       200:
 *         description: Usuario encontrado.
 *       404:
 *         description: Usuario no encontrado.
 *   put:
 *     summary: Actualizar datos de un usuario por ID (Administración/General)
 *     tags: [Usuarios]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre:
 *                 type: string
 *               correo:
 *                 type: string
 *               id_rol:
 *                 type: integer
 *               estado:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Usuario actualizado con éxito.
 *   delete:
 *     summary: Desactivar un usuario (Borrado lógico - estado false)
 *     tags: [Usuarios]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Usuario desactivado correctamente.
 */
router.get('/usuarios/:id', getUsuarioById);
router.put('/usuarios/:id', updateUsuario);
router.delete('/usuarios/:id', deleteUsuario);

/**
 * @swagger
 * /api/usuarios/login:
 *   post:
 *     summary: HU03 - Inicio de sesión de usuarios
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - correo
 *               - contrasena
 *             properties:
 *               correo:
 *                 type: string
 *                 example: "ana@mail.com"
 *               contrasena:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Sesión iniciada con éxito y cookie establecida.
 *       401:
 *         description: Contraseña incorrecta.
 *       404:
 *         description: El correo no está registrado.
 *       403:
 *         description: Usuario desactivado.
 */
router.post('/usuarios/login', loginUsuario);

/**
 * @swagger
 * /api/usuarios/perfil:
 *   put:
 *     summary: HU05 - Actualizar mi propio perfil y/o contraseña
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre:
 *                 type: string
 *               apellidos:
 *                 type: string
 *               correo:
 *                 type: string
 *               telefono:
 *                 type: string
 *               passwordActual:
 *                 type: string
 *               passwordNueva:
 *                 type: string
 *     responses:
 *       200:
 *         description: Perfil actualizado correctamente.
 *       401:
 *         description: No autorizado.
 */
// Agrega tu middleware de token si lo requieres, ej: router.put('/usuarios/perfil', verificarToken, updatePerfil);
router.put('/usuarios/perfil', updatePerfil);

/**
 * @swagger
 * /api/usuarios/recuperar-password:
 *   post:
 *     summary: HU04 - Solicitar enlace de recuperación de contraseña
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - correo
 *             properties:
 *               correo:
 *                 type: string
 *                 example: "ana@mail.com"
 *     responses:
 *       200:
 *         description: Instrucciones generadas con éxito.
 *       404:
 *         description: No se encontró una cuenta con este correo.
 */
router.post('/usuarios/recuperar-password', recuperarPassword);

/**
 * @swagger
 * /api/usuarios/actualizar-password:
 *   put:
 *     summary: HU04 - Actualizar contraseña mediante token de recuperación
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - nuevaPassword
 *             properties:
 *               token:
 *                 type: string
 *                 example: "abc123tokenhex"
 *               nuevaPassword:
 *                 type: string
 *                 example: "nuevaClave789"
 *     responses:
 *       200:
 *         description: Contraseña actualizada con éxito.
 *       400:
 *         description: Enlace inválido, expirado o faltan datos.
 */
router.put('/usuarios/actualizar-password', actualizarPassword);

export default router;