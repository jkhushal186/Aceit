package com.aceit.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Ink = Color(0xFF101820)
private val Paper = Color(0xFFF4F6F8)
private val Green = Color(0xFF168A55)
private val assets = listOf("Stocks", "Crypto", "US Stocks", "MF / ETFs", "Commodities", "Real Estate")
private val symbols = listOf(
    Triple("NIFTY 50", "NSE", "24,012.50"),
    Triple("SENSEX", "BSE", "79,802.45"),
    Triple("RELIANCE", "NSE", "1,245.60"),
    Triple("HDFC BANK", "NSE", "1,721.30"),
    Triple("BTC / USD", "CRYPTO", "67,420.00"),
    Triple("NASDAQ 100", "US", "21,385.20")
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { AceItApp() }
    }
}

@Composable
fun AceItApp() {
    var selected by remember { mutableStateOf<String?>(null) }
    var tab by remember { mutableStateOf("Markets") }
    MaterialTheme(colorScheme = lightColorScheme(primary = Green, background = Paper, surface = Color.White)) {
        Surface(Modifier.fillMaxSize(), color = Paper) {
            if (selected == null) {
                Column(Modifier.fillMaxSize().padding(horizontal = 22.dp, vertical = 30.dp)) {
                    Text("ACE IT", color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Black, letterSpacing = 3.sp)
                    Spacer(Modifier.height(28.dp))
                    Text("One app. Every market.", color = Ink, fontSize = 29.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Text("Choose your asset desk to get started.", color = Color(0xFF69747D), fontSize = 14.sp)
                    Spacer(Modifier.height(26.dp))
                    assets.forEachIndexed { i, name ->
                        val desc = listOf("NSE · BSE · Equity & F&O", "Spot · Perpetuals · Digital assets", "NASDAQ · NYSE · Global leaders", "Mutual funds · ETFs · Bonds", "Gold · Silver · Energy", "REITs · Commercial · Residential")[i]
                        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp).background(Color.White, RoundedCornerShape(18.dp)).clickable { selected = name }.padding(17.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(42.dp).background(listOf(Color(0xFFE3F5EA),Color(0xFFFFF0DF),Color(0xFFE8F0FF),Color(0xFFE2F5F2),Color(0xFFFFF4D9),Color(0xFFF3EBDD))[i], RoundedCornerShape(13.dp)), contentAlignment = Alignment.Center) {
                                Icon(listOf(Icons.Default.ShowChart,Icons.Default.CurrencyBitcoin,Icons.Default.Public,Icons.Default.AccountBalance,Icons.Default.Warehouse,Icons.Default.Apartment)[i], null, tint = Ink)
                            }
                            Spacer(Modifier.width(14.dp))
                            Column(Modifier.weight(1f)) { Text(name, color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 16.sp); Text(desc, color = Color(0xFF78828A), fontSize = 11.sp) }
                            Icon(Icons.Default.ChevronRight, null, tint = Color.Gray)
                        }
                    }
                    Spacer(Modifier.weight(1f))
                    Text("Market access at your fingertips", color = Color.Gray, fontSize = 11.sp, modifier = Modifier.align(Alignment.CenterHorizontally))
                }
            } else {
                Column(Modifier.fillMaxSize()) {
                    Row(Modifier.fillMaxWidth().background(Color.White).padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.ArrowBack, "Back", Modifier.clickable { selected = null }, tint = Ink)
                        Spacer(Modifier.width(16.dp))
                        Column { Text("ACE IT", fontWeight = FontWeight.Black, color = Ink, letterSpacing = 2.sp); Text(selected!!, color = Green, fontSize = 12.sp) }
                        Spacer(Modifier.weight(1f))
                        Icon(Icons.Default.NotificationsNone, "Notifications", tint = Ink)
                    }
                    Column(Modifier.padding(18.dp)) {
                        Text("Good evening", color = Color.Gray, fontSize = 13.sp)
                        Text("Your market desk", color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(18.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            listOf("NIFTY 50" to "24,012.50", "SENSEX" to "79,802.45").forEach { item ->
                                Column(Modifier.weight(1f).background(Color.White, RoundedCornerShape(16.dp)).padding(14.dp)) {
                                    Text(item.first, color = Color.Gray, fontSize = 11.sp); Spacer(Modifier.height(8.dp)); Text(item.second, color = Ink, fontWeight = FontWeight.Bold, fontSize = 19.sp); Text("+0.42%", color = Green, fontSize = 12.sp)
                                }
                            }
                        }
                        Spacer(Modifier.height(22.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) { Text(tab, color = Ink, fontSize = 19.sp, fontWeight = FontWeight.Bold); Spacer(Modifier.weight(1f)); Text("See all", color = Green, fontSize = 12.sp) }
                    }
                    LazyColumn(Modifier.weight(1f).padding(horizontal = 18.dp)) {
                        items(symbols) { s ->
                            Row(Modifier.fillMaxWidth().padding(vertical = 5.dp).background(Color.White, RoundedCornerShape(14.dp)).padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) { Text(s.first, color = Ink, fontWeight = FontWeight.SemiBold); Text(s.second, color = Color.Gray, fontSize = 11.sp) }
                                Text(s.third, color = Ink, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                    NavigationBar(containerColor = Color.White) {
                        listOf("Markets" to Icons.Default.ShowChart, "Watchlist" to Icons.Default.StarBorder, "Portfolio" to Icons.Default.PieChart, "Profile" to Icons.Default.Person).forEach { (label, icon) ->
                            NavigationBarItem(selected = tab == label, onClick = { tab = label }, icon = { Icon(icon, null) }, label = { Text(label, fontSize = 10.sp) })
                        }
                    }
                }
            }
        }
    }
}
