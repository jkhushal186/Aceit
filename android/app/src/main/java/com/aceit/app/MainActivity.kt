package com.aceit.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoGraph
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.CandlestickChart
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.NotificationsNone
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PieChart
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.StarBorder
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Ink = Color(0xFF18212B)
private val Muted = Color(0xFF75808C)
private val CanvasBg = Color(0xFFF6F8FA)
private val Accent = Color(0xFF176B55)
private val AccentSoft = Color(0xFFE8F3EF)
private val Line = Color(0xFFE9EDF0)
private val Rise = Color(0xFF16845B)
private val Fall = Color(0xFFD14D52)

private data class Instrument(
    val symbol: String,
    val name: String,
    val exchange: String,
    val asset: String,
    val price: String,
    val change: String,
    val positive: Boolean
)

private data class PaperOrder(
    val symbol: String,
    val side: String,
    val quantity: String,
    val type: String
)

private val instruments = listOf(
    Instrument("RELIANCE", "Reliance Industries", "NSE", "Stocks", "₹1,245.60", "+0.82%", true),
    Instrument("HDFCBANK", "HDFC Bank", "NSE", "Stocks", "₹1,721.30", "-0.34%", false),
    Instrument("TCS", "Tata Consultancy Services", "NSE", "Stocks", "₹3,842.10", "+1.16%", true),
    Instrument("INFY", "Infosys", "NSE", "Stocks", "₹1,582.40", "+0.48%", true),
    Instrument("BTC / INR", "Bitcoin", "CRYPTO", "Crypto", "₹56,18,420", "+2.34%", true),
    Instrument("ETH / INR", "Ethereum", "CRYPTO", "Crypto", "₹2,94,810", "-0.71%", false),
    Instrument("NVDA", "NVIDIA Corporation", "NASDAQ", "US Stocks", "$142.18", "+1.42%", true),
    Instrument("AAPL", "Apple Inc.", "NASDAQ", "US Stocks", "$231.40", "-0.28%", false),
    Instrument("NIFTYBEES", "Nippon India ETF Nifty 50", "NSE", "MF / ETFs", "₹262.80", "+0.38%", true),
    Instrument("GOLDBEES", "Nippon India ETF Gold", "NSE", "MF / ETFs", "₹72.15", "+0.61%", true),
    Instrument("GOLD", "Gold", "COMEX", "Commodities", "$2,650.20", "+0.25%", true)
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { AceItApp() }
    }
}

@Composable
private fun AceItApp() {
    var tab by remember { mutableStateOf("Home") }
    var asset by remember { mutableStateOf("All") }
    var query by remember { mutableStateOf("") }
    var selected by remember { mutableStateOf<Instrument?>(null) }
    var tradeSide by remember { mutableStateOf("BUY") }
    var tradeDialog by remember { mutableStateOf(false) }
    var quantity by remember { mutableStateOf("1") }
    var watchlist by remember { mutableStateOf(setOf("RELIANCE", "BTC / INR", "NVDA")) }
    var paperOrders by remember { mutableStateOf(listOf<PaperOrder>()) }

    val filtered = instruments.filter {
        (asset == "All" || it.asset == asset) &&
            (query.isBlank() || it.symbol.contains(query, true) || it.name.contains(query, true))
    }

    MaterialTheme(colorScheme = lightColorScheme(
        primary = Accent,
        onPrimary = Color.White,
        background = CanvasBg,
        surface = Color.White,
        onSurface = Ink
    )) {
        Scaffold(
            containerColor = CanvasBg,
            bottomBar = {
                if (selected == null) {
                    NavigationBar(containerColor = Color.White) {
                        val tabs = listOf(
                            Triple("Home", Icons.Filled.Home, "Home"),
                            Triple("Watchlist", Icons.Filled.StarBorder, "Watchlist"),
                            Triple("Orders", Icons.Filled.ReceiptLong, "Orders"),
                            Triple("Portfolio", Icons.Filled.PieChart, "Portfolio"),
                            Triple("Profile", Icons.Filled.Person, "Profile")
                        )
                        tabs.forEach { item ->
                            NavigationBarItem(
                                selected = tab == item.first,
                                onClick = { tab = item.first },
                                icon = { Icon(item.second, contentDescription = item.third) },
                                label = { Text(item.first, fontSize = 10.sp) }
                            )
                        }
                    }
                }
            }
        ) { padding ->
            if (selected != null) {
                InstrumentDetail(
                    instrument = selected!!,
                    saved = watchlist.contains(selected!!.symbol),
                    onBack = { selected = null },
                    onWatch = {
                        watchlist = if (watchlist.contains(selected!!.symbol)) {
                            watchlist - selected!!.symbol
                        } else {
                            watchlist + selected!!.symbol
                        }
                    },
                    onBuy = { tradeSide = "BUY"; quantity = "1"; tradeDialog = true },
                    onSell = { tradeSide = "SELL"; quantity = "1"; tradeDialog = true }
                )
            } else {
                when (tab) {
                    "Home" -> HomeScreen(
                        padding = padding,
                        asset = asset,
                        onAsset = { asset = it },
                        query = query,
                        onQuery = { query = it },
                        rows = filtered,
                        watchlist = watchlist,
                        onOpen = { selected = it },
                        onWatch = { item ->
                            watchlist = if (watchlist.contains(item.symbol)) watchlist - item.symbol else watchlist + item.symbol
                        }
                    )
                    "Watchlist" -> WatchlistScreen(
                        padding = padding,
                        rows = instruments.filter { watchlist.contains(it.symbol) },
                        onOpen = { selected = it },
                        onRemove = { item -> watchlist = watchlist - item.symbol }
                    )
                    "Orders" -> OrdersScreen(padding, paperOrders)
                    "Portfolio" -> PortfolioScreen(padding, paperOrders)
                    else -> ProfileScreen(padding)
                }
            }
        }

        if (tradeDialog && selected != null) {
            AlertDialog(
                onDismissRequest = { tradeDialog = false },
                title = { Text(tradeSide + " " + selected!!.symbol, fontWeight = FontWeight.Bold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Paper trading preview", color = Accent, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                        OutlinedTextField(
                            value = quantity,
                            onValueChange = { value -> quantity = value.filter { it.isDigit() }.take(6) },
                            label = { Text("Quantity") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                        )
                        Text("No broker is connected. This only records a simulated order on this device.",
                            color = Muted, fontSize = 12.sp, lineHeight = 17.sp)
                    }
                },
                confirmButton = {
                    Button(
                        onClick = {
                            if (quantity.isNotBlank() && quantity.toIntOrNull() != null && quantity.toInt() > 0) {
                                paperOrders = listOf(PaperOrder(selected!!.symbol, tradeSide, quantity, "Market · Paper")) + paperOrders
                                tradeDialog = false
                                selected = null
                                tab = "Orders"
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = if (tradeSide == "BUY") Accent else Fall)
                    ) { Text("Place paper order") }
                },
                dismissButton = { TextButton(onClick = { tradeDialog = false }) { Text("Cancel") } }
            )
        }
    }
}

@Composable
private fun HomeScreen(
    padding: PaddingValues,
    asset: String,
    onAsset: (String) -> Unit,
    query: String,
    onQuery: (String) -> Unit,
    rows: List<Instrument>,
    watchlist: Set<String>,
    onOpen: (Instrument) -> Unit,
    onWatch: (Instrument) -> Unit
) {
    val assetTypes = listOf("All", "Stocks", "Crypto", "US Stocks", "MF / ETFs", "Commodities")
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(padding),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 16.dp, bottom = 22.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("ACE IT", color = Accent, fontSize = 13.sp, fontWeight = FontWeight.Black, letterSpacing = 2.5.sp)
                    Text("Invest with clarity.", color = Ink, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                }
                Surface(shape = CircleShape, color = Color.White, modifier = Modifier.size(42.dp)) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Filled.NotificationsNone, contentDescription = "Notifications", tint = Ink)
                    }
                }
            }
        }
        item {
            OutlinedTextField(
                value = query,
                onValueChange = onQuery,
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                placeholder = { Text("Search stocks, crypto, ETFs...", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Filled.Search, null, tint = Muted) },
                trailingIcon = { Icon(Icons.Filled.Tune, null, tint = Muted) }
            )
        }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Markets at a glance", color = Ink, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Spacer(Modifier.weight(1f))
                    Text("DEMO SNAPSHOT", color = Muted, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    IndexCard("NIFTY 50", "24,012.50", "+0.42%", true, Modifier.weight(1f))
                    IndexCard("SENSEX", "79,802.45", "+0.31%", true, Modifier.weight(1f))
                }
                Text("Illustrative values only · not live market prices", color = Muted, fontSize = 10.sp)
            }
        }
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Ink),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Your investing space", color = Color(0xFFB7C8C2), fontSize = 12.sp)
                        Text("Build your watchlist and track every move.", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold, lineHeight = 24.sp)
                        Text("Explore multiple asset classes", color = Color(0xFFB7C8C2), fontSize = 11.sp)
                    }
                    Icon(Icons.Filled.AutoGraph, null, tint = Color(0xFF8ED4B6), modifier = Modifier.size(48.dp))
                }
            }
        }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Explore assets", color = Ink, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    assetTypes.forEach { type ->
                        FilterChip(
                            selected = asset == type,
                            onClick = { onAsset(type) },
                            label = { Text(type, fontSize = 12.sp) }
                        )
                    }
                }
            }
        }
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(if (asset == "All") "Popular instruments" else asset + " to explore",
                    color = Ink, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Spacer(Modifier.weight(1f))
                Text("Demo list", color = Muted, fontSize = 10.sp)
            }
        }
        if (rows.isEmpty()) {
            item { EmptyState("No matching instruments", "Try another symbol or asset class.") }
        } else {
            items(rows) { item ->
                InstrumentRow(
                    item = item,
                    saved = watchlist.contains(item.symbol),
                    onOpen = { onOpen(item) },
                    onWatch = { onWatch(item) }
                )
            }
        }
    }
}

@Composable
private fun IndexCard(title: String, value: String, change: String, positive: Boolean, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(17.dp)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(title, color = Muted, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            Text(value, color = Ink, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Text(change, color = if (positive) Rise else Fall, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun InstrumentRow(item: Instrument, saved: Boolean, onOpen: () -> Unit, onWatch: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().clickable { onOpen() },
        shape = RoundedCornerShape(15.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White)
    ) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(item.symbol, color = Ink, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                Text(item.name + " · " + item.exchange, color = Muted, fontSize = 10.sp)
            }
            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(item.price, color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                Text(item.change, color = if (item.positive) Rise else Fall, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
            Spacer(Modifier.width(6.dp))
            Icon(
                if (saved) Icons.Filled.Star else Icons.Filled.StarBorder,
                contentDescription = "Toggle watchlist",
                tint = if (saved) Color(0xFFE7A83E) else Muted,
                modifier = Modifier.size(22.dp).clickable { onWatch() }.padding(2.dp)
            )
        }
    }
}

@Composable
private fun InstrumentDetail(
    instrument: Instrument,
    saved: Boolean,
    onBack: () -> Unit,
    onWatch: () -> Unit,
    onBuy: () -> Unit,
    onSell: () -> Unit
) {
    Column(Modifier.fillMaxSize().background(CanvasBg)) {
        Row(
            Modifier.fillMaxWidth().background(Color.White).padding(horizontal = 18.dp, vertical = 15.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Filled.ArrowBack, "Back", Modifier.clickable { onBack() }, tint = Ink)
            Spacer(Modifier.width(14.dp))
            Column(Modifier.weight(1f)) {
                Text(instrument.symbol, color = Ink, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text(instrument.name + " · " + instrument.exchange, color = Muted, fontSize = 10.sp)
            }
            Icon(
                if (saved) Icons.Filled.Star else Icons.Filled.StarBorder,
                "Watchlist",
                Modifier.clickable { onWatch() },
                tint = if (saved) Color(0xFFE7A83E) else Muted
            )
        }
        Column(Modifier.weight(1f).padding(18.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(instrument.price, color = Ink, fontWeight = FontWeight.Bold, fontSize = 30.sp)
                Text(instrument.change + " today", color = if (instrument.positive) Rise else Fall, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                Text("Illustrative quote · delayed/live feed not connected", color = Muted, fontSize = 10.sp)
            }
            Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(18.dp)) {
                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("1D", "1W", "1M", "1Y", "5Y").forEachIndexed { index, period ->
                            Surface(color = if (index == 0) AccentSoft else CanvasBg, shape = RoundedCornerShape(8.dp)) {
                                Text(period, color = if (index == 0) Accent else Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                                    modifier = Modifier.clickable { }.padding(horizontal = 12.dp, vertical = 8.dp))
                            }
                        }
                    }
                    Sparkline(Modifier.fillMaxWidth().height(150.dp), instrument.positive)
                    Text("Chart preview · sample movement", color = Muted, fontSize = 10.sp)
                }
            }
            Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(18.dp)) {
                Column(Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Instrument overview", color = Ink, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    DetailLine("Asset class", instrument.asset)
                    DetailLine("Exchange", instrument.exchange)
                    DetailLine("Market data", "Demo only")
                }
            }
        }
        Row(Modifier.fillMaxWidth().background(Color.White).padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Button(onClick = onSell, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Fall), shape = RoundedCornerShape(12.dp)) { Text("Sell") }
            Button(onClick = onBuy, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Accent), shape = RoundedCornerShape(12.dp)) { Text("Buy") }
        }
    }
}

@Composable
private fun Sparkline(modifier: Modifier, positive: Boolean) {
    val values = if (positive) listOf(0.70f, 0.66f, 0.72f, 0.56f, 0.60f, 0.48f, 0.53f, 0.38f, 0.42f, 0.25f, 0.31f, 0.18f) else listOf(0.18f, 0.22f, 0.30f, 0.26f, 0.40f, 0.34f, 0.48f, 0.43f, 0.59f, 0.52f, 0.65f, 0.74f)
    Canvas(modifier) {
        val path = Path()
        val step = size.width / (values.size - 1)
        values.forEachIndexed { index, value ->
            val x = step * index
            val y = size.height * value
            if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(path, if (positive) Rise else Fall, style = Stroke(width = 4f))
    }
}

@Composable
private fun DetailLine(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(label, color = Muted, fontSize = 12.sp, modifier = Modifier.weight(1f))
        Text(value, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun WatchlistScreen(padding: PaddingValues, rows: List<Instrument>, onOpen: (Instrument) -> Unit, onRemove: (Instrument) -> Unit) {
    LazyColumn(
        Modifier.fillMaxSize().padding(padding),
        contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Watchlist", color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Bold)
            Text("Your saved instruments in one place", color = Muted, fontSize = 12.sp)
        }
        if (rows.isEmpty()) {
            item { EmptyState("Your watchlist is empty", "Tap the star on any instrument to save it here.") }
        } else {
            items(rows) { item ->
                InstrumentRow(item, true, { onOpen(item) }, { onRemove(item) })
            }
        }
    }
}

@Composable
private fun OrdersScreen(padding: PaddingValues, orders: List<PaperOrder>) {
    LazyColumn(
        Modifier.fillMaxSize().padding(padding),
        contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Orders", color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Bold)
            Text("Order history · paper simulator only", color = Muted, fontSize = 12.sp)
        }
        if (orders.isEmpty()) {
            item { EmptyState("No orders yet", "Your simulated orders will appear here. No exchange orders are placed.") }
        } else {
            items(orders) { order ->
                Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(15.dp)) {
                    Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(order.symbol, color = Ink, fontWeight = FontWeight.Bold)
                            Text(order.type + " · Qty " + order.quantity, color = Muted, fontSize = 11.sp)
                        }
                        Text(order.side, color = if (order.side == "BUY") Rise else Fall, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun PortfolioScreen(padding: PaddingValues, orders: List<PaperOrder>) {
    Column(
        Modifier.fillMaxSize().padding(padding).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(15.dp)
    ) {
        Text("Portfolio", color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Bold)
        Card(colors = CardDefaults.cardColors(containerColor = Ink), shape = RoundedCornerShape(20.dp)) {
            Column(Modifier.fillMaxWidth().padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Total portfolio value", color = Color(0xFFB7C8C2), fontSize = 12.sp)
                Text("—", color = Color.White, fontSize = 32.sp, fontWeight = FontWeight.Bold)
                Text("Connect a supported broker to view real holdings", color = Color(0xFFB7C8C2), fontSize = 11.sp)
            }
        }
        Text("Holdings", color = Ink, fontWeight = FontWeight.Bold, fontSize = 17.sp)
        EmptyState("No broker connected", "This native preview does not access demat accounts or execute trades.")
    }
}

@Composable
private fun ProfileScreen(padding: PaddingValues) {
    LazyColumn(
        Modifier.fillMaxSize().padding(padding),
        contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(13.dp)
    ) {
        item {
            Text("Profile", color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Bold)
            Text("Your ACE IT account space", color = Muted, fontSize = 12.sp)
        }
        item {
            Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(17.dp)) {
                Row(Modifier.fillMaxWidth().padding(17.dp), verticalAlignment = Alignment.CenterVertically) {
                    Surface(color = AccentSoft, shape = CircleShape, modifier = Modifier.size(48.dp)) {
                        Box(contentAlignment = Alignment.Center) { Icon(Icons.Filled.Person, null, tint = Accent) }
                    }
                    Spacer(Modifier.width(13.dp))
                    Column {
                        Text("Welcome to ACE IT", color = Ink, fontWeight = FontWeight.Bold)
                        Text("Broker account not connected", color = Muted, fontSize = 11.sp)
                    }
                }
            }
        }
        item { ProfileRow("Account & KYC", "Complete when brokerage integration is available") }
        item { ProfileRow("Bank accounts", "Not connected") }
        item { ProfileRow("Help & support", "ACE IT support") }
        item { ProfileRow("App settings", "Preferences and security") }
        item { Text("Native app preview · Demo data · No real orders", color = Muted, fontSize = 10.sp, modifier = Modifier.padding(top = 8.dp)) }
    }
}

@Composable
private fun ProfileRow(title: String, detail: String) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(14.dp)) {
        Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(title, color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                Text(detail, color = Muted, fontSize = 10.sp)
            }
            Icon(Icons.Filled.ChevronRight, null, tint = Muted)
        }
    }
}

@Composable
private fun EmptyState(title: String, detail: String) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Filled.CandlestickChart, null, tint = Accent, modifier = Modifier.size(30.dp))
            Text(title, color = Ink, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text(detail, color = Muted, fontSize = 11.sp, lineHeight = 16.sp)
        }
    }
}
