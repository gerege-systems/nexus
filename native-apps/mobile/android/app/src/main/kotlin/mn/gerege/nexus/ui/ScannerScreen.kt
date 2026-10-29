package mn.gerege.nexus.ui

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FlashOff
import androidx.compose.material.icons.filled.FlashOn
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.QrCode2
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import mn.gerege.nexus.AppConfig
import mn.gerege.nexus.AppState
import mn.gerege.nexus.R
import mn.gerege.nexus.shell.WorkAreaLink
import mn.gerege.nexus.ui.components.*
import mn.gerege.nexus.ui.theme.GwNavy
import mn.gerege.nexus.ui.theme.GwNavyLift
import mn.gerege.nexus.ui.theme.GwPlatform
import mn.gerege.nexus.ui.theme.GwScanLine
import mn.gerege.nexus.ui.theme.LocalGw
import mn.gerege.nexus.ui.theme.Montserrat
import java.util.concurrent.Executors

/**
 * QR скан (Mobile шугам 09) — бүрхүүлийн «Скан» таб. CameraX кадр → ML Kit QR;
 * «Зургаас сонгох» нь системийн зураг сонгогч + ижил decoder.
 *
 * Үр дүн: аппын өөрийн host-ын https холбоос (`AppConfig.linkHosts`, `WorkAreaLink`)
 * бол ажлын мужид нээж хаагдана; бусад бүхэн доод картад түүхий текстээр, «Хуулах».
 */
@androidx.annotation.OptIn(ExperimentalGetImage::class)
@Composable
fun ScannerScreen(state: AppState, onClose: () -> Unit) {
    BackHandler(onBack = onClose)
    DarkSystemBars()
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    fun cameraAllowed() = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    var granted by remember { mutableStateOf(cameraAllowed()) }
    var asked by remember { mutableStateOf(false) }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it; asked = true }
    LaunchedEffect(Unit) { if (!granted) permission.launch(Manifest.permission.CAMERA) }
    // Системийн тохиргооноос зөвшөөрөөд буцаж ирэхэд.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { granted = cameraAllowed() }

    var result by remember { mutableStateOf<String?>(null) }
    var notFound by remember { mutableStateOf(false) }
    var camera by remember { mutableStateOf<Camera?>(null) }
    var torch by remember { mutableStateOf(false) }
    val scanner = remember {
        BarcodeScanning.getClient(BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build())
    }
    val executor = remember { Executors.newSingleThreadExecutor() }
    DisposableEffect(Unit) {
        onDispose {
            runCatching { ProcessCameraProvider.getInstance(context).get().unbindAll() }
            executor.shutdown()
            scanner.close()
        }
    }

    fun handle(value: String) {
        if (result != null) return
        val path = WorkAreaLink.path(value, AppConfig.linkHosts)
        if (path != null) {
            state.openPath(path)
            onClose()
        } else {
            result = value
        }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        notFound = false
        val image = runCatching { InputImage.fromFilePath(context, uri) }.getOrNull()
        if (image == null) { notFound = true; return@rememberLauncherForActivityResult }
        scanner.process(image)
            .addOnSuccessListener { codes -> codes.firstNotNullOfOrNull { it.rawValue }?.let { result = null; handle(it) } ?: run { notFound = true } }
            .addOnFailureListener { notFound = true }
    }

    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(GwNavyLift, GwNavy)))) {
        Column(Modifier.fillMaxSize().statusBarsPadding(), horizontalAlignment = Alignment.CenterHorizontally) {
            // `.camtop`
            Row(Modifier.fillMaxWidth().padding(start = 18.dp, end = 18.dp, top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                LineIconButton(Icons.Filled.Close, stringResource(R.string.Settings_Close), dark = true, onClick = onClose)
                Text(stringResource(R.string.Scan_Title), color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold,
                     fontFamily = Montserrat, textAlign = TextAlign.Center, modifier = Modifier.weight(1f))
                if (camera?.cameraInfo?.hasFlashUnit() == true) {
                    LineIconButton(if (torch) Icons.Filled.FlashOn else Icons.Filled.FlashOff, stringResource(R.string.Scan_Flash), dark = true) {
                        torch = !torch
                        camera?.cameraControl?.enableTorch(torch)
                    }
                } else {
                    Spacer(Modifier.size(38.dp))
                }
            }
            // `.vf`: дэлгэцийн өргөний ~65% (самбар дээр 300-аас 196), 24dp радиус.
            Box(
                Modifier.padding(top = 22.dp).fillMaxWidth(0.65f).aspectRatio(1f)
                    .clip(RoundedCornerShape(24.dp)).background(Color.White.copy(alpha = 0.04f)),
            ) {
                if (granted) {
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { ctx ->
                            PreviewView(ctx).also { view ->
                                view.scaleType = PreviewView.ScaleType.FILL_CENTER
                                val future = ProcessCameraProvider.getInstance(ctx)
                                future.addListener({
                                    val provider = runCatching { future.get() }.getOrNull() ?: return@addListener
                                    val preview = Preview.Builder().build().also { it.setSurfaceProvider(view.surfaceProvider) }
                                    val analysis = ImageAnalysis.Builder()
                                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build()
                                    analysis.setAnalyzer(executor) { proxy ->
                                        val media = proxy.image
                                        if (media == null || result != null) { proxy.close(); return@setAnalyzer }
                                        scanner.process(InputImage.fromMediaImage(media, proxy.imageInfo.rotationDegrees))
                                            .addOnSuccessListener { codes -> codes.firstNotNullOfOrNull { it.rawValue }?.let(::handle) }
                                            .addOnCompleteListener { proxy.close() }
                                    }
                                    runCatching {
                                        provider.unbindAll()
                                        camera = provider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis)
                                    }
                                }, ContextCompat.getMainExecutor(ctx))
                            }
                        },
                    )
                }
                ScanFrame(Modifier.fillMaxSize())
            }
            Text(stringResource(R.string.Scan_Hint), color = Color.White.copy(alpha = 0.9f), fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                 fontFamily = Montserrat, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 14.dp, start = 24.dp, end = 24.dp))
            Row(
                Modifier.padding(top = 10.dp).clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = 0.12f))
                    .clickable { picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
                    .padding(horizontal = 12.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(Icons.Outlined.Image, null, tint = Color.White, modifier = Modifier.size(15.dp))
                Text(stringResource(R.string.Scan_Gallery), color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
            }
            if (notFound) {
                Text(stringResource(R.string.Scan_NotFound), color = Color.White.copy(alpha = 0.8f), fontSize = 12.sp, fontFamily = Montserrat,
                     modifier = Modifier.padding(top = 10.dp))
            }
            if (!granted) {
                Text(stringResource(R.string.Scan_Permission), color = Color.White.copy(alpha = 0.8f), fontSize = 12.sp, fontFamily = Montserrat,
                     textAlign = TextAlign.Center, modifier = Modifier.padding(top = 18.dp, start = 32.dp, end = 32.dp))
                LineButton(stringResource(R.string.Scan_Allow), style = LineButtonStyle.LIGHT, height = 44.dp,
                           modifier = Modifier.padding(top = 10.dp).width(180.dp)) {
                    // Нэг удаа татгалзсан бол систем дахин асуухгүй — аппын тохиргоо руу.
                    if (!asked) permission.launch(Manifest.permission.CAMERA)
                    else runCatching {
                        context.startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                                     Uri.fromParts("package", context.packageName, null)))
                    }
                }
            }
        }
        result?.let { value -> ResultCard(value, Modifier.align(Alignment.BottomCenter), onAgain = { result = null }) }
    }
}

/** `.vf > i` булангууд (38dp, 4dp зураас, 22dp радиус) ба `.laser` — дээш доош гүйнэ. */
@Composable
private fun ScanFrame(modifier: Modifier) {
    val sweep by rememberInfiniteTransition(label = "laser").animateFloat(
        initialValue = 0.18f, targetValue = 0.82f,
        animationSpec = infiniteRepeatable(tween(1800, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "laser-y",
    )
    Canvas(modifier) {
        val stroke = 4.dp.toPx()
        val len = 38.dp.toPx()
        val r = 22.dp.toPx()
        val h = stroke / 2
        val w = size.width
        val ht = size.height
        val corner = Path().apply {
            moveTo(h, len); lineTo(h, r); arcTo(Rect(h, h, h + 2 * r, h + 2 * r), 180f, 90f, false); lineTo(len, h)
            moveTo(w - len, h); lineTo(w - r, h); arcTo(Rect(w - h - 2 * r, h, w - h, h + 2 * r), 270f, 90f, false); lineTo(w - h, len)
            moveTo(w - h, ht - len); lineTo(w - h, ht - r); arcTo(Rect(w - h - 2 * r, ht - h - 2 * r, w - h, ht - h), 0f, 90f, false); lineTo(w - len, ht - h)
            moveTo(len, ht - h); lineTo(r, ht - h); arcTo(Rect(h, ht - h - 2 * r, h + 2 * r, ht - h), 90f, 90f, false); lineTo(h, ht - len)
        }
        drawPath(corner, GwScanLine, style = Stroke(stroke, cap = StrokeCap.Round))
        val y = ht * sweep
        val inset = 18.dp.toPx()
        drawLine(GwScanLine.copy(alpha = 0.3f), Offset(inset, y), Offset(w - inset, y), 10.dp.toPx(), StrokeCap.Round)
        drawLine(GwScanLine, Offset(inset, y), Offset(w - inset, y), 2.dp.toPx())
    }
}

/** `.paycard`-ын хэлбэр: уншсан түүхий утга + «Хуулах». */
@Composable
private fun ResultCard(value: String, modifier: Modifier, onAgain: () -> Unit) {
    val gw = LocalGw.current
    val context = LocalContext.current
    Column(
        modifier.padding(12.dp).fillMaxWidth()
            .background(gw.surface1, RoundedCornerShape(20.dp)).padding(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.size(36.dp).background(GwPlatform.copy(alpha = 0.1f), RoundedCornerShape(11.dp)), contentAlignment = Alignment.Center) {
                Icon(Icons.Outlined.QrCode2, null, tint = GwPlatform, modifier = Modifier.size(20.dp))
            }
            Text(stringResource(R.string.Scan_Result), color = gw.fg1, fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat)
        }
        Text(value, color = gw.fg1, fontSize = 13.sp, fontFamily = FontFamily.Monospace, maxLines = 6,
             modifier = Modifier.padding(vertical = 10.dp).fillMaxWidth().background(gw.bg, RoundedCornerShape(10.dp)).padding(10.dp))
        LineButton(stringResource(R.string.Scan_Copy), Icons.Outlined.ContentCopy, height = 50.dp) {
            context.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("QR", value))
        }
        Text(stringResource(R.string.Scan_Again), color = gw.fg3, fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFamily = Montserrat,
             textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().clickable(onClick = onAgain).padding(top = 12.dp, bottom = 2.dp))
    }
}
